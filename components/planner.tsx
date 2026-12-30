"use client";

import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { WEEKDAYS, addDays, dayDiff, dueLabel, longDate, weekday } from "@/lib/dates";
import { PRIORITY, type Task } from "@/lib/domain";
import { PLANNER_DAYS, planDays } from "@/lib/planner";
import { useApp } from "./provider";
import { NoSpacesShown, SpaceFilter } from "./space-filter";
import { DoneCheck, PriorityTag, StatusTag, TopicTag } from "./ui";

const UNDATED = "undated";

export function Planner() {
  const { spaces, tasks, hiddenSpaceIds, today, openTask, openSpace, patchTask } = useApp();
  const [week, setWeek] = useState(0); // weeks away from today, so the board follows midnight
  const [dragging, setDragging] = useState<Task | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );

  const shown = spaces.filter((s) => !hiddenSpaceIds.includes(s.id));
  const start = addDays(today, week * PLANNER_DAYS);
  const plan = planDays(tasks.filter((t) => shown.some((s) => s.id === t.space_id)), start, today);
  const newTask = (due_date?: string) => (shown.length ? openTask({ space_id: shown[0].id, due_date }) : openSpace({}));

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">לוח ימים</h1>
        <button className="btn-main" onClick={() => newTask(week === 0 ? today : start)}><Plus size={18} /> משימה חדשה</button>
      </header>
      <div className="mt-4 mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex items-center gap-1">
          <button className="btn-quiet me-2" onClick={() => setWeek(0)} disabled={week === 0}>היום</button>
          <button className="icon-btn" onClick={() => setWeek(week - 1)} aria-label="7 הימים הקודמים"><ChevronRight size={22} /></button>
          <button className="icon-btn" onClick={() => setWeek(week + 1)} aria-label="7 הימים הבאים"><ChevronLeft size={22} /></button>
          <h2 className="ms-2 text-lg font-bold" aria-live="polite">{longDate(start, today)} עד {longDate(addDays(start, PLANNER_DAYS - 1), today)}</h2>
        </div>
        {spaces.length > 0 && <SpaceFilter />}
      </div>

      {!shown.length && spaces.length > 0 ? <NoSpacesShown /> : (
        <DndContext
          id="planner" sensors={sensors} collisionDetection={pointerWithin}
          onDragStart={({ active }) => setDragging(tasks.find((t) => t.id === active.id) ?? null)}
          onDragCancel={() => setDragging(null)}
          onDragEnd={({ over }) => {
            const due_date = over && (over.id === UNDATED ? null : String(over.id));
            if (dragging && over && dragging.due_date !== due_date) patchTask(dragging.id, { due_date });
            setDragging(null);
          }}
        >
          <div key={start} className="-mx-4 grid snap-x scroll-px-4 auto-cols-[minmax(72vw,1fr)] grid-flow-col gap-2 overflow-x-auto px-4 pb-3 sm:-mx-7 sm:scroll-px-7 sm:auto-cols-[minmax(9.5rem,1fr)] sm:px-7">
            {plan.late.length > 0 && (
              <section className="flex min-h-[55vh] snap-start flex-col rounded-xl bg-late/8 p-1.5" aria-label="באיחור">
                <header className="flex h-13 items-center gap-2 px-1.5 font-bold text-late">באיחור <span className="font-semibold tabular-nums">{plan.late.length}</span></header>
                <ul className="space-y-2">{plan.late.map((t) => <DayCard key={t.id} task={t} showDate />)}</ul>
              </section>
            )}
            {plan.days.map((d) => <DayColumn key={d.date} date={d.date} tasks={d.tasks} onNew={() => newTask(d.date)} />)}
          </div>
          <Undated tasks={plan.undated} />
          <DragOverlay>{dragging && <Card task={dragging} lifted />}</DragOverlay>
        </DndContext>
      )}
    </>
  );
}

function DayColumn({ date, tasks, onNew }: { date: string; tasks: Task[]; onNew: () => void }) {
  const { today } = useApp();
  const { setNodeRef, isOver } = useDroppable({ id: date });
  const diff = dayDiff(date, today);
  const name = `יום ${WEEKDAYS[weekday(date)]}`;
  const label = diff === 0 ? "היום" : diff === 1 ? "מחר" : diff === -1 ? "אתמול" : name;
  const open = tasks.filter((t) => t.status !== "done").length;
  return (
    <section
      ref={setNodeRef} aria-label={`${label}, ${longDate(date, today)}`}
      className={`flex min-h-[55vh] snap-start flex-col rounded-xl p-1.5 transition-colors ${isOver ? "bg-brand/15" : diff === 0 ? "bg-brand-soft ring-2 ring-brand ring-inset" : "bg-ink/5"}`}
    >
      <header className="flex h-13 items-center gap-2 ps-1.5">
        <div className="min-w-0 flex-1 leading-tight">
          <h3 className="truncate font-bold">{label} {open > 0 && <span className="font-semibold text-dim tabular-nums">{open}</span>}</h3>
          <p className="truncate text-sm text-dim">{label === name ? "" : `${WEEKDAYS[weekday(date)]} `}{Number(date.slice(8))}.{Number(date.slice(5, 7))}</p>
        </div>
        <button className="icon-btn -me-1" onClick={onNew} aria-label={`משימה חדשה ל-${longDate(date, today)}`}><Plus size={18} /></button>
      </header>
      <ul className="space-y-2">{tasks.map((t) => <DayCard key={t.id} task={t} />)}</ul>
    </section>
  );
}

function Undated({ tasks }: { tasks: Task[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: UNDATED });
  return (
    <section ref={setNodeRef} className={`mt-3 rounded-xl border border-dashed p-3 ${isOver ? "border-brand bg-brand/10" : "border-ink/20"}`}>
      <h3 className="text-sm font-bold text-dim">{tasks.length ? "בלי תאריך יעד, אפשר לגרור ליום בלוח" : "בלי תאריך יעד"}</h3>
      {tasks.length > 0 && <ul className="mt-2 grid gap-2 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]">{tasks.map((t) => <DayCard key={t.id} task={t} />)}</ul>}
    </section>
  );
}

function DayCard({ task, showDate }: { task: Task; showDate?: boolean }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id });
  return (
    <li ref={setNodeRef} {...listeners} className={`touch-manipulation select-none ${isDragging ? "opacity-30" : ""}`}>
      <Card task={task} showDate={showDate} />
    </li>
  );
}

function Card({ task, showDate, lifted }: { task: Task; showDate?: boolean; lifted?: boolean }) {
  const { spaces, today, openTask, patchTask } = useApp();
  const space = spaces.find((s) => s.id === task.space_id);
  const done = task.status === "done";
  return (
    <div
      className={`flex gap-1.5 rounded-lg border border-line border-s-4 bg-panel ps-2 ${lifted ? "rotate-2 shadow-lift" : "shadow-card hover:border-ink/25"}`}
      style={{ borderInlineStartColor: PRIORITY[task.priority].color }}
    >
      <span className="pt-2.5"><DoneCheck task={task} onToggle={() => patchTask(task.id, { status: done ? "new" : "done" })} /></span>
      <button className="min-w-0 flex-1 py-2.5 pe-2 text-start" onClick={() => openTask({ id: task.id })}>
        <span className={`block leading-snug font-semibold break-words ${done ? "text-dim line-through" : ""}`}>{task.title}</span>
        <span className="mt-1 flex items-center gap-1.5 text-[13px] text-dim">
          <span className="size-2 shrink-0 rounded-[3px]" style={{ background: space?.color }} aria-hidden /><span className="truncate">{space?.name}</span>
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <TopicTag topic={task.topic} space={space} />
          <PriorityTag priority={task.priority} />
          {!done && <StatusTag status={task.status} />}
          {showDate && task.due_date && <span className="text-sm font-bold text-late">{dueLabel(task.due_date, today)}</span>}
        </span>
      </button>
    </div>
  );
}
