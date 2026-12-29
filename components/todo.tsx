"use client";

import { ArrowDownWideNarrow, ArrowUpNarrowWide, ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { PRIORITIES, PRIORITY, byPriority, type Space, type Task } from "@/lib/domain";
import { useApp } from "./provider";
import { DoneCheck, DueTag, PriorityTag, StatusTag } from "./ui";

export function Todo({ space, tasks }: { space: Space; tasks: Task[] }) {
  const { addTask } = useApp();
  const [title, setTitle] = useState("");
  const [urgentFirst, setUrgentFirst] = useState(true);
  const [showDone, setShowDone] = useState(true);

  const open = tasks.filter((t) => t.status !== "done").sort(byPriority);
  const done = tasks.filter((t) => t.status === "done").sort((a, b) => (b.completed_on ?? "").localeCompare(a.completed_on ?? "") || b.id - a.id);
  const order = urgentFirst ? PRIORITIES : [...PRIORITIES].reverse();

  async function quickAdd(e: React.FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return;
    setTitle("");
    if (!(await addTask({ space_id: space.id, title: text }))) setTitle(text);
  }

  return (
    <>
      <form onSubmit={quickAdd} className="flex gap-2">
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder="הוספה מהירה: מה צריך לעשות?" aria-label="שם המשימה החדשה" />
        <button className="btn-quiet h-11" disabled={!title.trim()}><Plus size={18} /> הוספה</button>
      </form>

      <div className="mt-4 mb-1 flex items-center justify-between">
        <span className="font-semibold text-dim">{open.length} פתוחות</span>
        <button className="btn px-2 text-dim hover:text-ink" onClick={() => setUrgentFirst(!urgentFirst)}>
          {urgentFirst ? <ArrowDownWideNarrow size={18} aria-hidden /> : <ArrowUpNarrowWide size={18} aria-hidden />}
          {urgentFirst ? "מדחוף לנמוך" : "מנמוך לדחוף"}
        </button>
      </div>

      {!open.length && <p className="rounded-xl border border-dashed border-line py-12 text-center text-dim">{done.length ? "הכול הושלם." : "אין כאן עדיין משימות."}</p>}
      <div className="space-y-5">
        {order.map((p) => {
          const list = open.filter((t) => t.priority === p);
          return list.length > 0 && (
            <section key={p}>
              <h2 className="mb-1.5 flex items-center gap-2 font-bold" style={{ color: PRIORITY[p].text }}>
                <span className="size-2.5 rounded-full" style={{ background: PRIORITY[p].color }} aria-hidden /> {PRIORITY[p].label}
              </h2>
              <Rows tasks={list} />
            </section>
          );
        })}
      </div>

      {done.length > 0 && (
        <section className="mt-7">
          <button className="flex h-10 items-center gap-1.5 font-bold text-dim" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}>
            <ChevronDown size={18} className={`transition-transform ${showDone ? "" : "rotate-90"}`} aria-hidden /> הושלמו ({done.length})
          </button>
          {showDone && <Rows tasks={done} />}
        </section>
      )}
    </>
  );
}

function Rows({ tasks }: { tasks: Task[] }) {
  const { today, openTask, patchTask } = useApp();
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel shadow-card">
      {tasks.map((t) => {
        const done = t.status === "done";
        return (
          <li key={t.id} className="flex items-center gap-3 border-s-4 ps-3 hover:bg-page/60" style={{ borderInlineStartColor: PRIORITY[t.priority].color }}>
            <DoneCheck task={t} onToggle={() => patchTask(t.id, { status: done ? "new" : "done" })} />
            <button className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 py-3 pe-4 text-start" onClick={() => openTask({ id: t.id })}>
              <span className="min-w-[60%] flex-1 sm:min-w-0">
                <span className={`block text-base font-semibold ${done ? "text-dim line-through" : ""}`}>{t.title}</span>
                {t.notes && <span className="line-clamp-1 text-sm text-dim">{t.notes}</span>}
              </span>
              <span className="sm:w-20"><StatusTag status={t.status} /></span>
              <span className="empty:hidden sm:w-36 sm:empty:block"><DueTag task={t} today={today} /></span>
              <span className="sm:w-20"><PriorityTag priority={t.priority} /></span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
