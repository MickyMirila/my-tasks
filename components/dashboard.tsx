"use client";

import { Plus } from "lucide-react";
import { WEEKDAYS, longDate, weekStart, weekday } from "@/lib/dates";
import { byPriority, type Task } from "@/lib/domain";
import { useApp } from "./provider";
import { NoSpacesShown, SpaceFilter } from "./space-filter";
import { DoneCheck, DueTag, PriorityTag, StatusTag, TopicTag } from "./ui";

export function Dashboard() {
  const { spaces, tasks, hiddenSpaceIds, today, openTask, openSpace } = useApp();
  const shown = spaces.filter((s) => !hiddenSpaceIds.includes(s.id));
  const open = tasks.filter((t) => t.status !== "done" && shown.some((s) => s.id === t.space_id)).sort(byPriority);

  // Each task appears once, in the most pressing group it belongs to.
  const late = open.filter((t) => t.due_date !== null && t.due_date < today);
  const forToday = open.filter((t) => t.due_date === today);
  const urgent = open.filter((t) => t.priority === "urgent" && !(t.due_date !== null && t.due_date <= today));

  const closed = tasks.filter((t) => t.completed_on !== null && t.completed_on >= weekStart(today) && shown.some((s) => s.id === t.space_id)).length;
  // Groups with nothing in them share one line instead of a heading each.
  const empty = [!late.length && "באיחור", !forToday.length && "להיום", !urgent.length && (late.length || forToday.length ? "דחופות נוספות" : "דחופות")].filter(Boolean);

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
      <header>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl font-extrabold">דשבורד</h1>
          <button className="btn-main" onClick={() => openTask({ space_id: shown[0]?.id })}><Plus size={18} /> משימה חדשה</button>
        </div>
        <p className="mt-1 flex flex-wrap gap-x-4 text-dim">
          <span>יום {WEEKDAYS[weekday(today)]}, {longDate(today, today)}</span>
          {shown.length > 0 && <span className="tabular-nums">{open.length} פתוחות, {closed} נסגרו השבוע</span>}
        </p>
      </header>

      <div className="mt-4"><SpaceFilter counts /></div>

      {shown.length === 0 ? (
        <NoSpacesShown />
      ) : (
        <div className="mt-6 space-y-6">
          <Group title="באיחור" tasks={late} alert />
          <Group title="להיום" tasks={forToday} />
          <Group title="דחוף" tasks={urgent} />
          {empty.length > 0 && <p className="text-dim">אין משימות {[empty.slice(0, -1).join(", "), empty.at(-1)].filter(Boolean).join(" או ")}.</p>}
        </div>
      )}
    </div>
  );
}

function Group({ title, tasks, alert }: { title: string; tasks: Task[]; alert?: boolean }) {
  const { spaces, today, openTask, patchTask } = useApp();
  if (!tasks.length) return null;
  return (
    <section>
      <h2 className={`mb-2 flex items-baseline gap-2 text-lg font-bold ${alert ? "text-late" : ""}`}>
        {title} <span className="text-base font-semibold text-dim tabular-nums">{tasks.length}</span>
      </h2>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel shadow-card">
        {tasks.map((t) => {
          const space = spaces.find((s) => s.id === t.space_id)!;
          return (
            <li key={t.id} className="flex items-center gap-3 ps-4 hover:bg-page/60">
              <DoneCheck task={t} onToggle={() => patchTask(t.id, { status: "done" })} />
              <button className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 py-2.5 pe-4 text-start" onClick={() => openTask({ id: t.id })}>
                <span className="w-full text-base font-semibold sm:w-auto sm:min-w-0 sm:flex-1">{t.title}</span>
                <span className="flex items-center gap-1.5 text-sm font-semibold sm:w-24"><span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: space.color }} aria-hidden /><span className="truncate">{space.name}</span></span>
                <TopicTag topic={t.topic} space={space} />
                <span className="hidden w-20 sm:inline"><StatusTag status={t.status} /></span>
                <span className="sm:w-36"><DueTag task={t} today={today} /></span>
                <span className="sm:w-20"><PriorityTag priority={t.priority} /></span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
