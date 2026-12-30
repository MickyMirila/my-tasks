"use client";

import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, closestCorners, pointerWithin, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type DragOverEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus } from "lucide-react";
import { useState } from "react";
import { PRIORITY, STATUS, STATUSES, type Space, type Status, type Task } from "@/lib/domain";
import { useApp } from "./provider";
import { DueTag, PriorityTag, STATUS_ICON, TopicTag } from "./ui";

type Columns = Record<Status, Task[]>;

const toColumns = (tasks: Task[]): Columns => {
  const sorted = [...tasks].sort((a, b) => a.position - b.position || a.id - b.id);
  return Object.fromEntries(STATUSES.map((s) => [s, sorted.filter((t) => t.status === s)])) as Columns;
};
const isStatus = (id: unknown): id is Status => STATUSES.includes(id as Status);
const columnOf = (cols: Columns, id: unknown) => (isStatus(id) ? id : STATUSES.find((s) => cols[s].some((t) => t.id === id)));

// Prefer what is under the pointer; fall back to corners for keyboard dragging.
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const cards = hits.filter((h) => !isStatus(h.id));
  return cards.length ? cards : hits.length ? hits : closestCorners(args);
};

export function Kanban({ space, tasks, topic }: { space: Space; tasks: Task[]; topic: string | null }) {
  const { patchTask } = useApp();
  // While dragging, the board works on its own copy so cards can make room.
  const [drag, setDrag] = useState<{ task: Task; cols: Columns } | null>(null);
  const cols = drag?.cols ?? toColumns(tasks);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }),
  );

  function onOver({ active, over }: DragOverEvent) {
    setDrag((d) => {
      if (!d || !over) return d;
      const from = columnOf(d.cols, active.id);
      const to = columnOf(d.cols, over.id);
      if (!from || !to || from === to) return d;
      const target = [...d.cols[to]];
      const index = target.findIndex((t) => t.id === over.id);
      target.splice(index < 0 ? target.length : index, 0, d.task);
      return { ...d, cols: { ...d.cols, [from]: d.cols[from].filter((t) => t.id !== active.id), [to]: target } };
    });
  }

  function onEnd({ active, over }: DragEndEvent) {
    if (!drag) return;
    setDrag(null);
    const status = columnOf(drag.cols, active.id);
    if (!over || !status) return;
    let list = drag.cols[status];
    const from = list.findIndex((t) => t.id === active.id);
    const to = list.findIndex((t) => t.id === over.id);
    if (to >= 0 && to !== from) list = arrayMove(list, from, to);
    const index = list.findIndex((t) => t.id === active.id);
    const before = toColumns(tasks)[status];
    if (drag.task.status === status && before[index]?.id === active.id) return; // dropped where it was
    const prev = list[index - 1]?.position;
    const next = list[index + 1]?.position;
    const position = prev !== undefined && next !== undefined ? (prev + next) / 2 : prev !== undefined ? prev + 1024 : next !== undefined ? next - 1024 : 0;
    patchTask(drag.task.id, { status, position });
  }

  return (
    <DndContext
      id="kanban" sensors={sensors} collisionDetection={collision}
      onDragStart={({ active }) => {
        const task = tasks.find((t) => t.id === active.id);
        if (task) setDrag({ task, cols: toColumns(tasks) });
      }}
      onDragOver={onOver} onDragEnd={onEnd} onDragCancel={() => setDrag(null)}
    >
      <div className="-mx-4 grid snap-x auto-cols-[minmax(15.5rem,1fr)] grid-flow-col gap-3 overflow-x-auto px-4 pb-3 sm:-mx-7 sm:px-7">
        {STATUSES.map((s) => <Column key={s} status={s} tasks={cols[s]} space={space} topic={topic} />)}
      </div>
      <DragOverlay>{drag && <Card task={drag.task} lifted />}</DragOverlay>
    </DndContext>
  );
}

function Column({ status, tasks, space, topic }: { status: Status; tasks: Task[]; space: Space; topic: string | null }) {
  const { openTask } = useApp();
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const Icon = STATUS_ICON[status];
  return (
    <section ref={setNodeRef} className={`flex min-h-[60vh] snap-start flex-col rounded-xl p-2 transition-colors ${isOver ? "bg-brand/12" : "bg-ink/5"}`} aria-label={STATUS[status].label}>
      <header className="flex items-center gap-2 ps-2 pb-1.5 font-bold">
        <Icon size={17} className="text-dim" aria-hidden /> {STATUS[status].label}
        <span className="font-semibold text-dim tabular-nums">{tasks.length}</span>
        <button className="icon-btn ms-auto" onClick={() => openTask({ space_id: space.id, status, topic: topic ?? "" })} aria-label={`משימה חדשה בעמודה ${STATUS[status].label}`}><Plus size={18} /></button>
      </header>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-1 flex-col gap-2">
          {tasks.map((t) => <SortableCard key={t.id} task={t} />)}
          {!tasks.length && <li className="rounded-lg border border-dashed border-ink/20 py-7 text-center text-sm text-dim">אפשר לגרור לכאן משימות</li>}
        </ul>
      </SortableContext>
    </section>
  );
}

function SortableCard({ task }: { task: Task }) {
  const { openTask } = useApp();
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: task.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={isDragging ? "opacity-30" : ""}>
      <button {...attributes} {...listeners} aria-roledescription="כרטיס שאפשר לגרור" className="w-full touch-manipulation text-start" onClick={() => openTask({ id: task.id })}>
        <Card task={task} />
      </button>
    </li>
  );
}

function Card({ task, lifted }: { task: Task; lifted?: boolean }) {
  const { today, spaces } = useApp();
  return (
    <div
      className={`rounded-lg border border-line border-s-4 bg-panel p-3 ${lifted ? "rotate-2 shadow-lift" : "shadow-card hover:border-ink/25"}`}
      style={{ borderInlineStartColor: PRIORITY[task.priority].color }}
    >
      <p className={`text-base leading-snug font-semibold ${task.status === "done" ? "text-dim line-through" : ""}`}>{task.title}</p>
      {task.notes && <p className="mt-1 line-clamp-2 text-sm text-dim">{task.notes}</p>}
      {task.topic && <div className="mt-2 flex"><TopicTag topic={task.topic} color={spaces.find((s) => s.id === task.space_id)?.color} /></div>}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <PriorityTag priority={task.priority} />
        <DueTag task={task} today={today} />
      </div>
    </div>
  );
}
