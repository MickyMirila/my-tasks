"use client";

import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { WEEKDAYS, longDate, weekStart, weekday } from "@/lib/dates";
import { byPriority, type Space, type Task } from "@/lib/domain";
import { useApp } from "./provider";
import { DoneCheck, DueTag, PriorityTag, StatusTag, VIEW_ICON } from "./ui";

export function Dashboard() {
  const { spaces, tasks, hiddenSpaceIds, setHiddenSpaces, today, openTask, openSpace } = useApp();
  const shown = spaces.filter((s) => !hiddenSpaceIds.includes(s.id));
  const open = tasks.filter((t) => t.status !== "done" && shown.some((s) => s.id === t.space_id)).sort(byPriority);

  // Each task appears once, in the most pressing group it belongs to.
  const late = open.filter((t) => t.due_date !== null && t.due_date < today);
  const forToday = open.filter((t) => t.due_date === today);
  const urgent = open.filter((t) => t.priority === "urgent" && !(t.due_date !== null && t.due_date <= today));

  const toggle = (id: number) =>
    setHiddenSpaces(hiddenSpaceIds.includes(id) ? hiddenSpaceIds.filter((x) => x !== id) : [...hiddenSpaceIds, id]);

  if (!spaces.length) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <h1 className="text-2xl font-extrabold">מתחילים ממרחב ראשון</h1>
        <p className="mt-2 text-dim">מרחב מרכז משימות מתחום אחד, כמו בית, עבודה או לימודים.</p>
        <button className="btn-main mt-6" onClick={() => openSpace({})}><Plus size={18} /> מרחב חדש</button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">דשבורד</h1>
          <p className="text-dim">יום {WEEKDAYS[weekday(today)]}, {longDate(today, today)}</p>
        </div>
        <button className="btn-main" onClick={() => openTask({ space_id: shown[0]?.id })}><Plus size={18} /> משימה חדשה</button>
      </header>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="מרחבים שמוצגים בדשבורד">
        <span className="me-1 text-sm font-bold text-dim">מציגים:</span>
        {spaces.map((s) => {
          const on = !hiddenSpaceIds.includes(s.id);
          return (
            <button
              key={s.id} aria-pressed={on} onClick={() => toggle(s.id)}
              className={`flex h-10 items-center gap-2 rounded-full border px-4 font-semibold transition-colors ${on ? "bg-panel" : "border-line text-dim hover:bg-panel"}`}
              style={on ? { borderColor: s.color } : undefined}
            >
              <span className="grid size-4 place-items-center rounded-[5px] border-2 text-white" style={{ borderColor: on ? s.color : "#aab3ac", background: on ? s.color : "transparent" }}>
                {on && <Check size={11} strokeWidth={4} aria-hidden />}
              </span>
              {s.name}
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 rounded-xl border border-dashed border-line py-12 text-center text-dim">לא נבחרו מרחבים. לחיצה על מרחב למעלה תציג אותו כאן.</p>
      ) : (
        <>
          <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="מצב המרחבים">
            {shown.map((s) => <SpaceCard key={s.id} space={s} tasks={tasks.filter((t) => t.space_id === s.id)} today={today} />)}
          </section>
          <div className="mt-8 space-y-7">
            <Group title="באיחור" tasks={late} empty="אין משימות באיחור." alert />
            <Group title="להיום" tasks={forToday} empty="אין משימות להיום." />
            <Group title="דחוף" tasks={urgent} empty={late.length || forToday.length ? "אין משימות דחופות נוספות." : "אין משימות דחופות."} />
          </div>
        </>
      )}
    </div>
  );
}

function SpaceCard({ space, tasks, today }: { space: Space; tasks: Task[]; today: string }) {
  const Icon = VIEW_ICON[space.view];
  const open = tasks.filter((t) => t.status !== "done");
  const late = open.filter((t) => t.due_date !== null && t.due_date < today).length;
  const closed = tasks.filter((t) => t.completed_on !== null && t.completed_on >= weekStart(today)).length;
  const stats = [["פתוחות", open.length], ["באיחור", late], ["נסגרו השבוע", closed]] as const;
  return (
    <Link href={`/space/${space.id}`} className="rounded-xl border border-line bg-panel p-4 shadow-card transition-shadow hover:shadow-lift">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <span className="grid size-8 place-items-center rounded-lg text-white" style={{ background: space.color }}><Icon size={17} aria-hidden /></span>
        <span className="truncate">{space.name}</span>
      </h2>
      <dl className="mt-3 grid grid-cols-3">
        {stats.map(([label, n]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm text-dim">{label}</dt>
            <dd className={`text-2xl font-extrabold tabular-nums ${label === "באיחור" && n > 0 ? "text-late" : ""}`}>{n}</dd>
          </div>
        ))}
      </dl>
    </Link>
  );
}

function Group({ title, tasks, empty, alert }: { title: string; tasks: Task[]; empty: string; alert?: boolean }) {
  const { spaces, today, openTask, patchTask } = useApp();
  return (
    <section>
      <h2 className={`mb-2 flex items-baseline gap-2 text-lg font-bold ${alert && tasks.length ? "text-late" : ""}`}>
        {title} <span className="text-base font-semibold text-dim tabular-nums">{tasks.length}</span>
      </h2>
      {tasks.length === 0 ? <p className="text-dim">{empty}</p> : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel shadow-card">
          {tasks.map((t) => {
            const space = spaces.find((s) => s.id === t.space_id)!;
            return (
              <li key={t.id} className="flex items-center gap-3 ps-4 hover:bg-page/60">
                <DoneCheck task={t} onToggle={() => patchTask(t.id, { status: "done" })} />
                <button className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 py-3 pe-4 text-start" onClick={() => openTask({ id: t.id })}>
                  <span className="min-w-[55%] flex-1 text-base font-semibold sm:min-w-0">{t.title}</span>
                  <span className="flex items-center gap-1.5 text-sm font-semibold sm:w-24"><span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: space.color }} aria-hidden /><span className="truncate">{space.name}</span></span>
                  <span className="hidden w-20 sm:inline"><StatusTag status={t.status} /></span>
                  <span className="sm:w-36"><DueTag task={t} today={today} /></span>
                  <span className="sm:w-20"><PriorityTag priority={t.priority} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
