"use client";

import { ArrowDownWideNarrow, ArrowUpNarrowWide, ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { PRIORITIES, PRIORITY, byPriority, type Space, type Task } from "@/lib/domain";
import { useApp } from "./provider";
import { DoneCheck, DueTag, PriorityTag, StatusTag, TopicTag } from "./ui";

export function Todo({ space, tasks, topics, topic }: { space: Space; tasks: Task[]; topics: string[]; topic: string | null }) {
  const { addTask, openTask } = useApp();
  const [title, setTitle] = useState("");
  const [urgentFirst, setUrgentFirst] = useState(true);
  const [showDone, setShowDone] = useState(true);
  const [folded, setFolded] = useState<string[]>([]);

  const open = tasks.filter((t) => t.status !== "done").sort(byPriority);
  const done = tasks.filter((t) => t.status === "done").sort((a, b) => (b.completed_on ?? "").localeCompare(a.completed_on ?? "") || b.id - a.id);
  // Every topic keeps its heading, even with nothing open in it.
  const groups = topic !== null ? [topic] : [...topics, ...(open.some((t) => !t.topic) ? [""] : [])];
  const order = urgentFirst ? PRIORITIES : [...PRIORITIES].reverse();

  async function quickAdd(e: React.FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return;
    setTitle("");
    if (!(await addTask({ space_id: space.id, title: text, topic: topic ?? "" }))) setTitle(text);
  }

  return (
    <>
      <form onSubmit={quickAdd} className="flex gap-2">
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder={topic ? `הוספה מהירה אל ${topic}` : "הוספה מהירה: מה צריך לעשות?"} aria-label="שם המשימה החדשה" />
        <button className="btn-quiet h-11" disabled={!title.trim()}><Plus size={18} /> הוספה</button>
      </form>

      <div className="mt-4 mb-1 flex items-center justify-between">
        <span className="font-semibold text-dim">{open.length} פתוחות</span>
        <button className="btn px-2 text-dim hover:text-ink" onClick={() => setUrgentFirst(!urgentFirst)}>
          {urgentFirst ? <ArrowDownWideNarrow size={18} aria-hidden /> : <ArrowUpNarrowWide size={18} aria-hidden />}
          {urgentFirst ? "מדחוף לנמוך" : "מנמוך לדחוף"}
        </button>
      </div>

      {!open.length && !topics.length && <p className="rounded-xl border border-dashed border-line py-12 text-center text-dim">{done.length ? "הכול הושלם." : "אין כאן עדיין משימות."}</p>}
      <div className="space-y-5">
        {topics.length > 0 && groups.map((name) => {
          const list = order.flatMap((p) => open.filter((t) => t.topic === name && t.priority === p));
          const shut = folded.includes(name);
          const label = name || "בלי נושא";
          return (
            <section key={name} aria-label={label}>
              <div className="mb-1.5 flex items-center border-b-2 pb-0.5" style={{ borderColor: `${space.color}40` }}>
                <h2 className="min-w-0 flex-1">
                  <button className="flex h-10 w-full items-center gap-2 text-lg font-bold" aria-expanded={!shut} onClick={() => setFolded(shut ? folded.filter((f) => f !== name) : [...folded, name])}>
                    <ChevronDown size={18} className={`shrink-0 text-dim transition-transform ${shut ? "rotate-90" : ""}`} aria-hidden />
                    <span className="truncate" style={{ color: name ? space.color : undefined }}>{label}</span>
                    <span className="font-semibold text-dim tabular-nums">{list.length}</span>
                  </button>
                </h2>
                <button className="icon-btn" onClick={() => openTask({ space_id: space.id, topic: name })} aria-label={`משימה חדשה: ${label}`}><Plus size={18} /></button>
              </div>
              {!shut && list.length > 0 && <Rows tasks={list} />}
            </section>
          );
        })}
        {!topics.length && order.map((p) => {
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
          {showDone && <Rows tasks={done} color={space.color} />}
        </section>
      )}
    </>
  );
}

/** With a color, each row also shows its topic; under a topic heading that would only repeat it. */
function Rows({ tasks, color }: { tasks: Task[]; color?: string }) {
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
              {color && <TopicTag topic={t.topic} color={color} />}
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
