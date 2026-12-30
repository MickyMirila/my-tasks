"use client";

import { CalendarDays, Check, CircleDashed, CirclePause, CirclePlay, Columns3, ListTodo, Tag, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { dueLabel } from "@/lib/dates";
import { PRIORITY, STATUS, topicColor, type Priority, type Space, type Status, type Task, type View } from "@/lib/domain";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-lg bg-brand text-white"><Check size={21} strokeWidth={3} aria-hidden /></span>
      <span className="text-xl font-extrabold">המשימות שלי</span>
    </span>
  );
}

export const VIEW_ICON: Record<View, typeof Columns3> = { kanban: Columns3, todo: ListTodo, calendar: CalendarDays };
export const STATUS_ICON: Record<Status, typeof Columns3> = { new: CircleDashed, in_progress: CirclePlay, paused: CirclePause, done: Check };

export function PriorityTag({ priority }: { priority: Priority }) {
  const p = PRIORITY[priority];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[13px] font-bold whitespace-nowrap" style={{ background: p.soft, color: p.text }}>
      <span className="size-2 rounded-full" style={{ background: p.color }} aria-hidden />
      {p.label}
    </span>
  );
}

export function StatusTag({ status }: { status: Status }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className="inline-flex items-center gap-1 text-sm whitespace-nowrap text-dim">
      <Icon size={15} aria-hidden /> {STATUS[status].label}
    </span>
  );
}

export const topicStyle = (color: string) => ({ background: `${color}1f`, color: `color-mix(in srgb, ${color} 82%, black)` });

export function TopicTag({ topic, space }: { topic: string; space?: Space }) {
  if (!topic || !space) return null;
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md px-2 py-0.5 text-[13px] font-bold" style={topicStyle(topicColor(space, topic))}>
      <Tag size={12} className="shrink-0" aria-hidden /> <span className="truncate">{topic}</span>
    </span>
  );
}

export function DueTag({ task, today }: { task: Task; today: string }) {
  if (!task.due_date) return null;
  const late = task.status !== "done" && task.due_date < today;
  return (
    <span className={`inline-flex items-center gap-1 text-sm whitespace-nowrap ${late ? "font-bold text-late" : "text-dim"}`}>
      <CalendarDays size={15} aria-hidden /> {late && "באיחור, "}{dueLabel(task.due_date, today)}
    </span>
  );
}

export function DoneCheck({ task, onToggle }: { task: Task; onToggle: () => void }) {
  const done = task.status === "done";
  return (
    <button
      type="button" role="checkbox" aria-checked={done} aria-label={`הושלמה: ${task.title}`} onClick={onToggle}
      className="group -m-2 grid size-10 shrink-0 place-items-center"
    >
      <span className={`grid size-6 place-items-center rounded-full border-2 transition-colors ${done ? "border-brand bg-brand text-white" : "border-[#aab3ac] text-transparent group-hover:border-brand group-hover:text-brand/60"}`}>
        <Check size={14} strokeWidth={3.5} aria-hidden />
      </span>
    </button>
  );
}

/** Native modal dialog: focus trap, Escape and backdrop click included. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    // showModal focuses the first control (the close button), so point it at the right field.
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, []);
  return (
    <dialog
      ref={ref} className="sheet rise" aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="p-5 sm:p-6">
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <button type="button" className="icon-btn -me-2" onClick={onClose} aria-label="סגירה"><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
