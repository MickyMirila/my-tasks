import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { resolvePending, runAgent, type CallModel } from "../lib/agent";
import { createSession, isPassword, isValidSession } from "../lib/auth";
import { addDays, dueLabel, isIsoDate, monthGrid, today, weekStart } from "../lib/dates";
import { closeDb, db } from "../lib/db";
import { planDays } from "../lib/planner";
import { countAgentRequest, createSpace, createTask, listSpaces, listTasks, updateSpace, updateTasks } from "../lib/store";

const PORT = 5611;
let pg: PGlite;
let server: PGLiteSocketServer;
let home: number;
let work: number;
const now = today();

before(async () => {
  process.env.DATABASE_URL = `postgres://postgres@127.0.0.1:${PORT}/postgres`;
  process.env.APP_PASSWORD = "test-password";
  pg = await PGlite.create();
  server = new PGLiteSocketServer({ db: pg, port: PORT, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
});
after(async () => {
  await closeDb();
  await server.stop();
  await pg.close();
});
beforeEach(async () => {
  await db.query("TRUNCATE mytasks_spaces, mytasks_tasks, mytasks_pending_actions RESTART IDENTITY CASCADE");
  home = (await createSpace({ name: "בית", color: "#0f8a6d", view: "todo" })).id;
  work = (await createSpace({ name: "עבודה", color: "#2563c9", view: "kanban" })).id;
  for (let i = 1; i <= 5; i++) await createTask({ space_id: home, title: `בית ${i}`, due_date: addDays(now, -i) });
  for (let i = 1; i <= 2; i++) await createTask({ space_id: work, title: `עבודה ${i}`, due_date: addDays(now, i) });
});

/** Plays back scripted tool calls, one array per model step, and records what the tools returned. */
function script(...steps: [string, object][][]) {
  const outputs: any[] = [];
  const seen: string[] = [];
  let i = 0;
  const model: CallModel = async (system, input) => {
    seen.push(system);
    for (const item of input) {
      if ("type" in item && item.type === "function_call_output") outputs[Number(item.call_id)] = JSON.parse(item.output as string);
    }
    const calls = steps[i++] ?? [];
    let id = steps.slice(0, i - 1).flat().length;
    return {
      output_text: calls.length ? "" : "תשובה",
      output: calls.map(([name, args]) => ({ type: "function_call", name, arguments: JSON.stringify(args), call_id: String(id++) })) as any,
    };
  };
  return { model, outputs, seen };
}
const ask = (scope: "all" | number, s: ReturnType<typeof script>) => runAgent([{ role: "user", content: "בקשה" }], scope, s.model);
const statuses = async () => (await listTasks()).map((t) => t.status);

test("adds up to three tasks right away, with the date and default space", async () => {
  const r = await ask(home, script([["add_tasks", { tasks: [{ title: "לקנות חלב" }, { title: "להתקשר לסבתא", due_date: addDays(now, 1) }, { title: "ארנונה" }] }]]));
  assert.equal(r.pending, null);
  assert.deepEqual(r.done, ["נוספו 3 משימות"]);
  const added = (await listTasks([home])).slice(-3);
  assert.deepEqual(added.map((t) => t.title), ["לקנות חלב", "להתקשר לסבתא", "ארנונה"]);
  assert.equal(added[1].due_date, addDays(now, 1));
});

test("asks before changing more than three tasks, then runs once on approval", async () => {
  const r = await ask("all", script([["update_tasks", { all: true, changes: { status: "done" } }]]));
  assert.equal(r.pending?.count, 7);
  assert.ok((await statuses()).every((s) => s === "new"), "nothing changes before approval");
  assert.equal((await resolvePending(r.pending!.id, true)).reply, "בוצע: עודכנו 7 משימות.");
  assert.ok((await listTasks()).every((t) => t.status === "done" && t.completed_on === now));
  assert.equal((await resolvePending(r.pending!.id, true)).changed, false, "a plan can't be replayed");
});

test("splitting a big change into small calls still needs approval", async () => {
  const [a, b, c, d] = (await listTasks([home])).map((t) => t.id);
  const step = (id: number): [string, object][] => [["update_tasks", { ids: [id], changes: { priority: "urgent" } }]];
  const s = script(step(a), step(b), step(c), step(d));
  const r = await ask("all", s);
  assert.equal(r.pending?.count, 4);
  assert.equal(s.outputs[3].result, "waiting_for_approval");
  assert.ok((await listTasks()).every((t) => t.priority === "medium"));
});

test("a single deletion waits for approval, and declining keeps the task", async () => {
  const [{ id }] = await listTasks([home]);
  const call = () => ask(home, script([["delete_tasks", { ids: [id] }]]));
  const declined = await call();
  assert.equal(declined.pending?.count, 1);
  assert.equal(declined.pending?.destructive, true);
  await resolvePending(declined.pending!.id, false);
  assert.equal((await resolvePending(declined.pending!.id, true)).changed, false);
  assert.equal((await listTasks()).length, 7);
  await resolvePending((await call()).pending!.id, true);
  assert.equal((await listTasks()).length, 6);
});

test("expired approvals do nothing", async () => {
  const r = await ask(home, script([["delete_tasks", { all: true }]]));
  await db.query("UPDATE mytasks_pending_actions SET expires_at = now() - interval '1 minute'");
  assert.equal((await resolvePending(r.pending!.id, true)).changed, false);
  assert.equal((await listTasks()).length, 7);
});

test("only sees and touches the selected space", async () => {
  const outside = (await listTasks([home]))[0].id;
  const s = script([
    ["read_tasks", {}],
    ["update_tasks", { ids: [outside], changes: { status: "done" } }],
    ["add_tasks", { tasks: [{ title: "x", space: "בית" }] }],
    ["update_tasks", { all: true, changes: { space: "בית" } }],
    ["update_tasks", { all: true, changes: { space_id: home } }],
    ["update_tasks", { all: true, changes: { status: "done" } }],
  ]);
  const r = await ask(work, s);
  assert.equal(s.outputs[0].total, 2);
  for (const i of [1, 2, 3, 4]) assert.ok(s.outputs[i].error, `call ${i} is refused`);
  assert.deepEqual(r.done, ["עודכנו 2 משימות"]);
  assert.ok((await listTasks([home])).every((t) => t.status === "new"));
  assert.ok(!s.seen[0].includes('"בית"'));
});

test("bad filters are errors, not wider selections", async () => {
  const s = script([
    ["update_tasks", { due_before: "מחר", changes: { status: "done" } }],
    ["update_tasks", { status: "סגור", changes: { status: "done" } }],
    ["update_tasks", { changes: { status: "done" } }],
    ["update_tasks", { ids: [], all: true, changes: { status: "done" } }],
    ["delete_tasks", {}],
    ["update_tasks", { all: true, changes: { due_date: "2026-02-30" } }],
  ]);
  const r = await ask("all", s);
  assert.ok(s.outputs.every((o) => o.error));
  assert.equal(r.pending, null);
  assert.ok((await statuses()).every((x) => x === "new"));
});

test("overdue filter, relative shift, and no-op changes", async () => {
  const s = script([
    ["update_tasks", { overdue: true, changes: { due_date: addDays(now, 1) } }],
    ["update_tasks", { space: "עבודה", changes: { shift_days: 7 } }],
    ["update_tasks", { space: "עבודה", changes: { status: "new" } }],
  ]);
  const r = await ask("all", s);
  assert.equal(r.pending?.count, 7);
  assert.equal(s.outputs[2].result, "nothing_to_change");
  await resolvePending(r.pending!.id, true);
  assert.ok((await listTasks([home])).every((t) => t.due_date === addDays(now, 1)));
  assert.deepEqual((await listTasks([work])).map((t) => t.due_date), [addDays(now, 8), addDays(now, 9)]);
});

test("a shift that would leave tasks overdue is refused, a target date works", async () => {
  // Home tasks are 1 to 5 days late, so +1 day leaves four of them in the past.
  const s = script(
    [["update_tasks", { overdue: true, changes: { shift_days: 1 } }]],
    [["update_tasks", { overdue: true, changes: { due_date: addDays(now, 1) } }]],
  );
  const r = await ask("all", s);
  assert.match(s.outputs[0].error, /4 tasks would still be overdue/);
  assert.equal(r.pending?.count, 5);
  await resolvePending(r.pending!.id, true);
  assert.ok((await listTasks([home])).every((t) => t.due_date === addDays(now, 1)));
});

test("summary counts", async () => {
  const [a] = await listTasks([work]);
  await updateTasks([a.id], { status: "done" });
  const s = script([["summarize_tasks", {}]]);
  await ask("all", s);
  const { total, open, overdue, closed_this_week } = s.outputs[0];
  assert.deepEqual({ total, open, overdue, closed_this_week }, { total: 7, open: 6, overdue: 5, closed_this_week: 1 });
});

test("a run that never finishes changes nothing", async () => {
  const [{ id }] = await listTasks();
  const r = await ask("all", script(...Array.from({ length: 12 }, (): [string, object][] => [["update_tasks", { ids: [id], changes: { status: "done" } }]])));
  assert.deepEqual([r.done, r.pending], [[], null]);
  assert.ok((await statuses()).every((x) => x === "new"));
});

test("completion date follows status", async () => {
  const [{ id }] = await listTasks();
  assert.equal((await updateTasks([id], { status: "done" }))[0].completed_on, now);
  assert.equal((await updateTasks([id], { status: "paused" }))[0].completed_on, null);
});

test("sessions: valid, tampered, expired, and password change", () => {
  const cookie = createSession();
  assert.ok(isValidSession(cookie));
  assert.ok(!isValidSession(cookie.replace(/^\d/, "9")));
  assert.ok(!isValidSession(undefined));
  assert.ok(!isValidSession(cookie, Date.now() + 31 * 86_400_000));
  assert.ok(isPassword("test-password") && !isPassword("test-passwor") && !isPassword(""));
  process.env.APP_PASSWORD = "changed";
  assert.ok(!isValidSession(cookie));
  delete process.env.APP_PASSWORD;
  assert.ok(isValidSession(undefined), "no password means open access");
  assert.ok(!isPassword(""));
  process.env.APP_PASSWORD = "test-password";
});

test("agent requests are counted per day", async () => {
  assert.equal(await countAgentRequest(), 1);
  assert.equal(await countAgentRequest(), 2);
});

test("dates", () => {
  assert.ok(isIsoDate("2028-02-29") && !isIsoDate("2027-02-29"));
  assert.equal(weekStart("2026-12-29"), "2026-12-27");
  assert.equal(dueLabel("2027-01-10", "2026-12-29"), "10 בינואר 2027");
  for (const [y, m] of [[2026, 1], [2026, 11], [2027, 0]]) {
    const grid = monthGrid(y, m);
    assert.equal(grid.length % 7, 0);
    assert.ok(grid.includes(`${y}-${String(m + 1).padStart(2, "0")}-01`));
  }
  assert.equal(today(new Date("2026-12-28T22:30:00Z")), "2026-12-29", "uses Israel time, not UTC");
});

test("day board: every task shows once, in the right place", async () => {
  await createTask({ space_id: work, title: "ללא תאריך" });
  await createTask({ space_id: work, title: "סגורה להיום", due_date: now, status: "done", priority: "urgent" });
  await createTask({ space_id: work, title: "פתוחה להיום", due_date: now, priority: "low" });
  const all = await listTasks();
  const titles = (tasks: { title: string }[]) => tasks.map((t) => t.title);

  const week = planDays(all, now, now);
  assert.equal(week.days.length, 7);
  assert.deepEqual(titles(week.days[0].tasks), ["פתוחה להיום", "סגורה להיום"], "open tasks come first");
  assert.deepEqual(titles(week.days[1].tasks), ["עבודה 1"]);
  assert.deepEqual(titles(week.late), ["בית 5", "בית 4", "בית 3", "בית 2", "בית 1"], "oldest first");
  assert.deepEqual(titles(week.undated), ["ללא תאריך"]);

  const lastWeek = planDays(all, addDays(now, -7), now);
  assert.deepEqual(lastWeek.late, [], "late tasks move to their own day once it is on screen");
  assert.equal(lastWeek.days.flatMap((d) => d.tasks).length, 5);
});

test("topics: listed on the space, renamed with their tasks, cleared on removal and on a move", async () => {
  const milk = await createTask({ space_id: home, title: "חלב", topic: "קניות" });
  const tires = await createTask({ space_id: home, title: "צמיגים", topic: "רכב" });
  const topics = async () => (await listSpaces()).find((s) => s.id === home)!.topics;
  const topicOf = async (id: number) => (await listTasks()).find((t) => t.id === id)!.topic;
  assert.deepEqual(await topics(), ["קניות", "רכב"]);

  await updateSpace(home, { topics: [{ was: "קניות", name: "רכב" }, { was: "רכב", name: "קניות" }, { was: null, name: "סידורים" }] });
  assert.deepEqual([await topicOf(milk.id), await topicOf(tires.id)], ["רכב", "קניות"], "names can be swapped");
  assert.deepEqual(await topics(), ["רכב", "קניות", "סידורים"]);

  await updateSpace(home, { topics: [{ was: "קניות", name: null }] });
  assert.deepEqual(await topics(), ["רכב", "סידורים"], "topics the editor didn't mention stay");
  assert.equal(await topicOf(tires.id), "");
  await updateSpace(home, { view: "kanban" });
  assert.deepEqual(await topics(), ["רכב", "סידורים"]);

  assert.equal((await updateTasks([milk.id], { space_id: home }))[0].topic, "רכב");
  assert.equal((await updateTasks([milk.id], { space_id: work }))[0].topic, "");
  assert.equal((await updateTasks([milk.id], { space_id: home, topic: "חדש" }))[0].topic, "חדש");
  assert.deepEqual(await topics(), ["רכב", "סידורים", "חדש"]);
  await assert.rejects(updateSpace(home, { topics: [{ was: null, name: "א" }, { was: null, name: "א" }] }));
});

test("agent uses existing topics, and opens a new one only when told to", async () => {
  await updateSpace(home, { topics: [{ was: null, name: "קניות" }] });
  const s = script(
    [
      ["add_tasks", { tasks: [{ title: "חלב", space: "בית", topic: "קניות" }] }],
      ["add_tasks", { tasks: [{ title: "x", space: "בית", topic: "קנייות" }] }],
      ["update_tasks", { space: "עבודה", changes: { topic: "קניות" } }],
      ["read_tasks", { topic: "אין כזה" }],
      ["add_tasks", { new_topic: true, tasks: [{ title: "טסט", space: "בית", topic: "רכב" }] }],
    ],
  );
  const r = await ask("all", s);
  assert.deepEqual(s.outputs.map((o) => Boolean(o.error)), [false, true, true, true, false]);
  assert.equal(r.pending, null);
  assert.match(s.seen[0], /"בית" \(topics: "קניות"\)/);
  assert.deepEqual((await listSpaces())[0].topics, ["קניות", "רכב"]);

  const read = script([["read_tasks", { topic: "קניות" }], ["update_tasks", { topic: "קניות", changes: { topic: null } }]]);
  await ask(home, read);
  assert.deepEqual(read.outputs[0].tasks.map((t: any) => [t.title, t.topic]), [["חלב", "קניות"]]);
  assert.ok((await listTasks([home])).every((t) => t.topic !== "קניות"));
});
