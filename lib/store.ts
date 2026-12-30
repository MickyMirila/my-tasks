import { db, transaction, type Db } from "./db";
import { isIsoDate } from "./dates";
import { PRIORITIES, STATUSES, VIEWS, type AppData, type NewTask, type Space, type Task, type TaskPatch, type TopicEdit, type View } from "./domain";

/** An error whose message is safe to show to the user. */
export class UserError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const SPACE_COLS = "id, name, color, view, topics";
const TASK_COLS = `id, space_id, title, topic, notes, priority, status, due_date, position,
  (completed_at AT TIME ZONE 'Asia/Jerusalem')::date AS completed_on`;

export const listSpaces = (conn: Db = db) => conn.query<Space>(`SELECT ${SPACE_COLS} FROM mytasks_spaces ORDER BY id`);

export const listTasks = (spaceIds?: number[], conn: Db = db) =>
  spaceIds
    ? conn.query<Task>(`SELECT ${TASK_COLS} FROM mytasks_tasks WHERE space_id = ANY($1::int[]) ORDER BY position, id`, [spaceIds])
    : conn.query<Task>(`SELECT ${TASK_COLS} FROM mytasks_tasks ORDER BY position, id`);

export async function loadAppData(): Promise<AppData> {
  const [spaces, tasks, settings] = await Promise.all([
    listSpaces(),
    listTasks(),
    db.query<{ value: number[] }>("SELECT value FROM mytasks_settings WHERE key = 'dashboard_hidden'"),
  ]);
  return { spaces, tasks, hiddenSpaceIds: settings[0]?.value ?? [] };
}

export async function setHiddenSpaces(ids: unknown) {
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) throw new UserError("בחירת מרחבים לא תקינה");
  await db.query(
    `INSERT INTO mytasks_settings (key, value) VALUES ('dashboard_hidden', $1::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [JSON.stringify(ids)],
  );
}

/** Counts one agent request and returns today's total. */
export async function countAgentRequest() {
  const [row] = await db.query<{ requests: number }>(
    `INSERT INTO mytasks_agent_usage (day, requests) VALUES ((now() AT TIME ZONE 'Asia/Jerusalem')::date, 1)
     ON CONFLICT (day) DO UPDATE SET requests = mytasks_agent_usage.requests + 1 RETURNING requests`,
  );
  return row.requests;
}

/* ---------- validation ---------- */

type Raw = Record<string, unknown>;

const MAX_TOPICS = 30;
const topicName = (v: unknown, required: boolean) => text(v, "שם נושא", 40, required);

function text(v: unknown, label: string, max: number, required: boolean) {
  if (typeof v !== "string") throw new UserError(`${label} לא תקין`);
  const s = v.trim();
  if (required && !s) throw new UserError(`חסר ${label}`);
  if (s.length > max) throw new UserError(`${label} ארוך מדי (עד ${max} תווים)`);
  return s;
}

function oneOf<T extends string>(v: unknown, options: readonly T[], label: string): T {
  if (!options.includes(v as T)) throw new UserError(`${label} לא מוכר`);
  return v as T;
}

/** Validates untrusted input (browser or model). Bad values are errors, never silently dropped. */
export function parseTaskPatch(raw: Raw): TaskPatch {
  const p: TaskPatch = {};
  if (raw.title !== undefined) p.title = text(raw.title, "שם משימה", 300, true);
  if (raw.topic !== undefined) p.topic = topicName(raw.topic, false);
  if (raw.notes !== undefined) p.notes = text(raw.notes, "תיאור", 5000, false);
  if (raw.priority !== undefined) p.priority = oneOf(raw.priority, PRIORITIES, "ערך עדיפות");
  if (raw.status !== undefined) p.status = oneOf(raw.status, STATUSES, "ערך סטטוס");
  if (raw.due_date !== undefined) {
    if (raw.due_date !== null && !isIsoDate(raw.due_date)) throw new UserError("תאריך יעד לא תקין");
    p.due_date = raw.due_date;
  }
  if (raw.space_id !== undefined) {
    if (!Number.isInteger(raw.space_id)) throw new UserError("מרחב לא תקין");
    p.space_id = raw.space_id as number;
  }
  if (raw.position !== undefined) {
    if (!Number.isFinite(raw.position)) throw new UserError("מיקום לא תקין");
    p.position = raw.position as number;
  }
  return p;
}

export function parseNewTask(raw: Raw): NewTask {
  const p = parseTaskPatch(raw);
  if (p.title === undefined) throw new UserError("חסר שם משימה");
  if (p.space_id === undefined) throw new UserError("חסר מרחב");
  return p as NewTask;
}

/* ---------- tasks ---------- */

export async function createTask(t: NewTask, conn: Db = db): Promise<Task> {
  const rows = await conn.query<Task>(
    // A topic that is new to the space joins its list in the same statement.
    `WITH s AS (
       UPDATE mytasks_spaces SET topics = CASE WHEN $8 = '' OR $8 = ANY(topics) THEN topics ELSE array_append(topics, $8::text) END
        WHERE id = $1 RETURNING id
     )
     INSERT INTO mytasks_tasks (space_id, title, notes, priority, status, due_date, completed_at, position, topic)
     SELECT s.id, $2, $3, $4, $5, $6::date, CASE WHEN $5 = 'done' THEN now() END,
            COALESCE($7::float8, (SELECT COALESCE(MAX(position), 0) + 1024 FROM mytasks_tasks)), $8
       FROM s
     RETURNING ${TASK_COLS}`,
    [t.space_id, t.title, t.notes ?? "", t.priority ?? "medium", t.status ?? "new", t.due_date ?? null, t.position ?? null, t.topic ?? ""],
  );
  if (!rows[0]) throw new UserError("המרחב לא נמצא", 404);
  return rows[0];
}

/** Updates any number of tasks. `within` limits the change to tasks living in those spaces. */
export async function updateTasks(
  ids: number[],
  patch: TaskPatch,
  opts: { within?: number[]; shiftDays?: number; conn?: Db } = {},
): Promise<Task[]> {
  const params: unknown[] = [ids];
  const bind = (v: unknown, cast = "") => `$${params.push(v)}${cast}`;
  const sets = ["updated_at = now()"];
  if (patch.title !== undefined) sets.push(`title = ${bind(patch.title)}`);
  if (patch.notes !== undefined) sets.push(`notes = ${bind(patch.notes)}`);
  if (patch.priority !== undefined) sets.push(`priority = ${bind(patch.priority)}`);
  const space = patch.space_id !== undefined && bind(patch.space_id, "::int");
  if (space) sets.push(`space_id = ${space}`);
  const topic = patch.topic !== undefined && bind(patch.topic, "::text");
  if (topic) sets.push(`topic = ${topic}`);
  // Topics belong to a space, so a task that moves without a new topic loses the old one.
  else if (space) sets.push(`topic = CASE WHEN space_id = ${space} THEN topic ELSE '' END`);
  if (patch.due_date !== undefined) sets.push(`due_date = ${bind(patch.due_date, "::date")}`);
  else if (opts.shiftDays) sets.push(`due_date = due_date + ${bind(opts.shiftDays, "::int")}`);
  if (patch.status !== undefined) {
    sets.push(`status = ${bind(patch.status)}`);
    sets.push(patch.status === "done" ? "completed_at = COALESCE(completed_at, now())" : "completed_at = NULL");
  }
  if (patch.position !== undefined) sets.push(`position = ${bind(patch.position, "::float8")}`);
  else if (patch.status !== undefined || patch.space_id !== undefined)
    // Land at the end of the target column; adding the id keeps bulk moves distinct.
    sets.push("position = (SELECT MAX(position) FROM mytasks_tasks) + id");
  const scope = opts.within ? ` AND space_id = ANY(${bind(opts.within)}::int[])` : "";
  try {
    return await (opts.conn ?? db).query<Task>(
      `WITH changed AS (UPDATE mytasks_tasks SET ${sets.join(", ")} WHERE id = ANY($1::int[])${scope} RETURNING *)${
        patch.topic
          ? `, listed AS (UPDATE mytasks_spaces SET topics = array_append(topics, ${topic})
               WHERE id IN (SELECT space_id FROM changed) AND NOT ${topic} = ANY(topics))`
          : ""
      } SELECT ${TASK_COLS} FROM changed`,
      params,
    );
  } catch (e) {
    if ((e as { code?: string }).code === "23503") throw new UserError("המרחב לא נמצא", 404);
    throw e;
  }
}

export async function deleteTasks(ids: number[], opts: { within?: number[]; conn?: Db } = {}): Promise<number> {
  const rows = await (opts.conn ?? db).query(
    `DELETE FROM mytasks_tasks WHERE id = ANY($1::int[]) AND ($2::int[] IS NULL OR space_id = ANY($2::int[])) RETURNING id`,
    [ids, opts.within ?? null],
  );
  return rows.length;
}

/* ---------- spaces ---------- */

function parseSpace(raw: Raw) {
  const p: { name?: string; color?: string; view?: View; topics?: TopicEdit[] } = {};
  if (raw.name !== undefined) p.name = text(raw.name, "שם מרחב", 40, true);
  if (raw.view !== undefined) p.view = oneOf(raw.view, VIEWS, "סוג תצוגה");
  if (raw.color !== undefined) {
    if (typeof raw.color !== "string" || !/^#[0-9a-f]{6}$/i.test(raw.color)) throw new UserError("צבע לא תקין");
    p.color = raw.color;
  }
  if (raw.topics !== undefined) {
    if (!Array.isArray(raw.topics) || raw.topics.length > 2 * MAX_TOPICS) throw new UserError("רשימת נושאים לא תקינה");
    p.topics = raw.topics.map((e: Raw | null) => ({
      was: e?.was == null ? null : topicName(e.was, true),
      name: e?.name == null ? null : topicName(e.name, true),
    }));
    const names = p.topics.flatMap((e) => e.name ?? []);
    if (new Set(names).size < names.length) throw new UserError("יש שני נושאים באותו שם");
    if (names.length > MAX_TOPICS) throw new UserError(`אפשר עד ${MAX_TOPICS} נושאים במרחב`);
  }
  return p;
}

export async function createSpace(raw: Raw): Promise<Space> {
  const p = parseSpace(raw);
  if (!p.name || !p.color || !p.view) throw new UserError("חסרים פרטים ליצירת המרחב");
  const [row] = await db.query<Space>(
    `INSERT INTO mytasks_spaces (name, color, view, topics) VALUES ($1, $2, $3, $4) RETURNING ${SPACE_COLS}`,
    [p.name, p.color, p.view, p.topics?.flatMap((e) => e.name ?? []) ?? []],
  );
  return row;
}

export async function updateSpace(id: number, raw: Raw): Promise<Space> {
  const p = parseSpace(raw);
  return transaction(async (tx) => {
    const [space] = await tx.query<Space>(`SELECT ${SPACE_COLS} FROM mytasks_spaces WHERE id = $1 FOR UPDATE`, [id]);
    if (!space) throw new UserError("המרחב לא נמצא", 404);
    let topics = space.topics;
    if (p.topics) {
      const edits = p.topics.filter((e) => e.was === null || space.topics.includes(e.was));
      // A topic the editor didn't know about, such as one the agent just added, is kept.
      const unseen = space.topics.filter((t) => !edits.some((e) => e.was === t));
      topics = [...new Set([...edits.flatMap((e) => e.name ?? []), ...unseen])];
      const known = edits.filter((e) => e.was !== null);
      // One statement, so swapping two names works.
      await tx.query(
        `UPDATE mytasks_tasks t SET topic = COALESCE(m.name, ''), updated_at = now()
           FROM unnest($2::text[], $3::text[]) AS m(was, name)
          WHERE t.space_id = $1 AND t.topic = m.was AND t.topic IS DISTINCT FROM m.name`,
        [id, known.map((e) => e.was), known.map((e) => e.name)],
      );
    }
    const [row] = await tx.query<Space>(
      `UPDATE mytasks_spaces SET name = COALESCE($2, name), color = COALESCE($3, color), view = COALESCE($4, view), topics = $5
        WHERE id = $1 RETURNING ${SPACE_COLS}`,
      [id, p.name ?? null, p.color ?? null, p.view ?? null, topics],
    );
    return row;
  });
}

export const deleteSpace = (id: number) => db.query("DELETE FROM mytasks_spaces WHERE id = $1", [id]);
