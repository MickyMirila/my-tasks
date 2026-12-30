"use client";

import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { MONTHS, WEEKDAYS, longDate, monthGrid } from "@/lib/dates";
import { PRIORITY, byPriority, type Space, type Task } from "@/lib/domain";
import { useApp } from "./provider";
import { Sheet } from "./ui";

const VISIBLE = 3;
const UNDATED = "undated";

export function Calendar({ space, tasks, topic }: { space: Space; tasks: Task[]; topic: string | null }) {
  const { today, openTask, patchTask } = useApp();
  const [[year, month], setMonth] = useState(() => [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1]);
  const [dragging, setDragging] = useState<Task | null>(null);
  const [dayOpen, setDayOpen] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );

  const move = (n: number) => {
    const d = new Date(Date.UTC(year, month + n, 1));
    setMonth([d.getUTCFullYear(), d.getUTCMonth()]);
  };
  const on = (day: string) => tasks.filter((t) => t.due_date === day).sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || byPriority(a, b));
  const undated = tasks.filter((t) => !t.due_date && t.status !== "done").sort(byPriority);

  return (
    <DndContext
      id="calendar" sensors={sensors} collisionDetection={pointerWithin}
      onDragStart={({ active }) => setDragging(tasks.find((t) => t.id === active.id) ?? null)}
      onDragCancel={() => setDragging(null)}
      onDragEnd={({ over }) => {
        const due_date = over && (over.id === UNDATED ? null : String(over.id));
        if (dragging && over && dragging.due_date !== due_date) patchTask(dragging.id, { due_date });
        setDragging(null);
      }}
    >
      <div className="mb-3 flex items-center gap-1">
        <button className="btn-quiet me-2" onClick={() => setMonth([Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1])}>היום</button>
        <button className="icon-btn" onClick={() => move(-1)} aria-label="החודש הקודם"><ChevronRight size={22} /></button>
        <button className="icon-btn" onClick={() => move(1)} aria-label="החודש הבא"><ChevronLeft size={22} /></button>
        <h2 className="ms-2 text-xl font-bold" aria-live="polite">{MONTHS[month]} {year}</h2>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-panel shadow-card">
        <div className="grid grid-cols-7 border-b border-line text-center text-sm font-bold text-dim">
          {WEEKDAYS.map((d) => <div key={d} className="py-2"><span className="max-sm:hidden">{d}</span><span className="sm:hidden" aria-hidden>{d === "שבת" ? "ש" : d === "ראשון" ? "א" : d === "שני" ? "ב" : d === "שלישי" ? "ג" : d === "רביעי" ? "ד" : d === "חמישי" ? "ה" : "ו"}׳</span></div>)}
        </div>
        <div className="grid grid-cols-7">
          {monthGrid(year, month).map((day) => (
            <Day
              key={day} day={day} tasks={on(day)} isToday={day === today} outside={Number(day.slice(5, 7)) - 1 !== month}
              onNew={() => openTask({ space_id: space.id, due_date: day, topic: topic ?? "" })} onMore={() => setDayOpen(day)}
            />
          ))}
        </div>
      </div>

      <Undated tasks={undated} />
      <DragOverlay>{dragging && <Pill task={dragging} lifted />}</DragOverlay>

      {dayOpen && (
        <Sheet title={longDate(dayOpen, today)} onClose={() => setDayOpen(null)}>
          <ul className="space-y-1.5">
            {on(dayOpen).map((t) => <li key={t.id}><button className="w-full text-start" onClick={() => { setDayOpen(null); openTask({ id: t.id }); }}><Pill task={t} large /></button></li>)}
          </ul>
          <button className="btn-quiet mt-4 w-full" onClick={() => { setDayOpen(null); openTask({ space_id: space.id, due_date: dayOpen, topic: topic ?? "" }); }}>משימה חדשה ליום הזה</button>
        </Sheet>
      )}
    </DndContext>
  );
}

function Day({ day, tasks, isToday, outside, onNew, onMore }: { day: string; tasks: Task[]; isToday: boolean; outside: boolean; onNew: () => void; onMore: () => void }) {
  const { today } = useApp();
  const { setNodeRef, isOver } = useDroppable({ id: day });
  const shown = tasks.length > VISIBLE ? tasks.slice(0, VISIBLE - 1) : tasks;
  return (
    <div
      ref={setNodeRef} onClick={onNew}
      className={`relative min-h-24 cursor-pointer border-b border-line p-1 transition-colors not-nth-[7n]:border-e sm:min-h-31 ${isOver ? "bg-brand/12" : outside ? "bg-page/70" : "hover:bg-brand-soft/50"}`}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onNew(); }} aria-label={`משימה חדשה ב-${longDate(day, today)}`}
        className={`mb-1 grid size-7 place-items-center rounded-full text-sm font-bold tabular-nums ${isToday ? "bg-brand text-white" : outside ? "text-dim/80" : ""}`}
      >
        {Number(day.slice(8))}
      </button>
      <div className="space-y-1">
        {shown.map((t) => <DraggablePill key={t.id} task={t} />)}
        {shown.length < tasks.length && (
          <button className="w-full rounded px-1 text-start text-[13px] font-bold text-dim hover:bg-ink/8" onClick={(e) => { e.stopPropagation(); onMore(); }}>
            עוד {tasks.length - shown.length}
          </button>
        )}
      </div>
    </div>
  );
}

function Undated({ tasks }: { tasks: Task[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: UNDATED });
  return (
    <section ref={setNodeRef} className={`mt-4 rounded-xl border border-dashed p-3 ${isOver ? "border-brand bg-brand/10" : "border-ink/20"}`}>
      <h3 className="text-sm font-bold text-dim">בלי תאריך יעד{tasks.length > 0 && ", אפשר לגרור ליום בלוח"}</h3>
      {tasks.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{tasks.map((t) => <div key={t.id} className="max-w-60"><DraggablePill task={t} /></div>)}</div>}
    </section>
  );
}

function DraggablePill({ task }: { task: Task }) {
  const { openTask } = useApp();
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id });
  return (
    <button
      ref={setNodeRef} {...listeners} title={task.title} className={`block w-full touch-manipulation text-start ${isDragging ? "opacity-30" : ""}`}
      onClick={(e) => { e.stopPropagation(); openTask({ id: task.id }); }}
    >
      <Pill task={task} />
    </button>
  );
}

function Pill({ task, lifted, large }: { task: Task; lifted?: boolean; large?: boolean }) {
  const p = PRIORITY[task.priority];
  const done = task.status === "done";
  return (
    <span
      className={`block truncate rounded-[5px] border-s-3 font-semibold ${large ? "px-3 py-2 text-base" : "px-1.5 py-0.5 text-[13px] max-sm:px-1 max-sm:text-[11px]"} ${done ? "line-through opacity-65" : ""} ${lifted ? "w-44 shadow-lift" : ""}`}
      style={{ background: p.soft, color: p.text, borderInlineStartColor: p.color }}
    >
      {task.title}
    </span>
  );
}
