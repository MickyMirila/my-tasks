"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { addDays, weekStart } from "@/lib/dates";
import { PRIORITIES, PRIORITY, STATUS, STATUSES, topicsOf } from "@/lib/domain";
import type { TaskPatch } from "@/lib/domain";
import { useApp, type TaskDialogState } from "./provider";
import { STATUS_ICON, Sheet } from "./ui";

export function TaskDialog({ state }: { state: TaskDialogState }) {
  const { tasks, spaces, today, addTask, patchTask, removeTask, openTask, openSpace } = useApp();
  const existing = "id" in state ? tasks.find((t) => t.id === state.id) : undefined;
  const preset = "id" in state ? {} : state;
  const [form, setForm] = useState({
    title: existing?.title ?? "",
    notes: existing?.notes ?? "",
    topic: existing?.topic ?? preset.topic ?? "",
    priority: existing?.priority ?? ("medium" as const),
    status: existing?.status ?? preset.status ?? ("new" as const),
    due_date: existing?.due_date ?? preset.due_date ?? null,
    space_id: existing?.space_id ?? preset.space_id ?? spaces[0]?.id,
  });
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const close = () => openTask(null);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  if ("id" in state && !existing) {
    return <Sheet title="המשימה כבר לא קיימת" onClose={close}><button className="btn-main" onClick={close}>סגירה</button></Sheet>;
  }
  if (form.space_id === undefined) {
    return (
      <Sheet title="קודם פותחים מרחב" onClose={close}>
        <p className="mb-4 text-dim">כל משימה שייכת למרחב.</p>
        <button className="btn-main" onClick={() => { close(); openSpace({}); }}>מרחב חדש</button>
      </Sheet>
    );
  }

  const topicsIn = (id: number) => {
    const space = spaces.find((s) => s.id === id);
    return space ? topicsOf(space, tasks) : [];
  };
  const topics = topicsIn(form.space_id);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setBusy(true);
    let ok: boolean;
    if (existing) {
      // Send only what changed, so an edit doesn't undo something the agent just did.
      const changed: TaskPatch = Object.fromEntries(Object.entries(form).filter(([k, v]) => existing[k as keyof typeof form] !== v));
      if ("space_id" in changed) changed.topic = form.topic; // a move clears the topic unless it is sent
      ok = !Object.keys(changed).length || (await patchTask(existing.id, changed));
    } else {
      ok = await addTask(form);
    }
    if (ok) close();
    else setBusy(false);
  }

  const chip = (on: boolean) => `flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2 text-[15px] font-semibold transition-colors ${on ? "" : "border-line hover:bg-page"}`;
  const dates = [["היום", today], ["מחר", addDays(today, 1)], ["שבוע הבא", addDays(weekStart(today), 7)], ["בלי תאריך", null]] as const;

  return (
    <Sheet title={existing ? "עריכת משימה" : "משימה חדשה"} onClose={close}>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <label className="field-label" htmlFor="task-title">כותרת</label>
          <input id="task-title" className="field text-lg font-semibold" value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={300} required data-autofocus={existing ? undefined : ""} />
        </div>

        <fieldset>
          <legend className="field-label">עדיפות</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[...PRIORITIES].reverse().map((p) => {
              const on = form.priority === p;
              const c = PRIORITY[p];
              return (
                <button key={p} type="button" aria-pressed={on} onClick={() => set({ priority: p })} className={chip(on)} style={on ? { background: c.soft, color: c.text, borderColor: c.color } : undefined}>
                  <span className="size-2.5 rounded-full" style={{ background: c.color }} aria-hidden /> {c.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="field-label">סטטוס</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STATUSES.map((s) => {
              const Icon = STATUS_ICON[s];
              const on = form.status === s;
              return (
                <button key={s} type="button" aria-pressed={on} onClick={() => set({ status: s })} className={`${chip(on)} ${on ? "border-brand bg-brand-soft" : ""}`}>
                  <Icon size={16} aria-hidden /> {STATUS[s].label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label className="field-label" htmlFor="task-due">תאריך יעד</label>
          <div className="flex flex-wrap gap-2">
            <input id="task-due" type="date" className="field h-10 w-44" value={form.due_date ?? ""} onChange={(e) => set({ due_date: e.target.value || null })} />
            {dates.map(([label, d]) => (
              <button key={label} type="button" aria-pressed={form.due_date === d} onClick={() => set({ due_date: d })} className={`${chip(form.due_date === d)} px-3 ${form.due_date === d ? "border-brand bg-brand-soft" : ""}`}>{label}</button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="task-space">מרחב</label>
          <select id="task-space" className="field" value={form.space_id} onChange={(e) => {
            const space_id = Number(e.target.value);
            setNaming(false);
            set({ space_id, topic: topicsIn(space_id).includes(form.topic) ? form.topic : "" });
          }}>
            {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>

        <fieldset>
          <legend className="field-label">נושא (לא חובה)</legend>
          <div className="flex flex-wrap gap-2">
            {topics.map((name) => {
              const on = !naming && form.topic === name;
              return <button key={name} type="button" aria-pressed={on} onClick={() => { setNaming(false); set({ topic: on ? "" : name }); }} className={`${chip(on)} px-3 ${on ? "border-brand bg-brand-soft" : ""}`}>{name}</button>;
            })}
            {naming
              ? <input autoFocus className="field h-10 w-48" value={form.topic} onChange={(e) => set({ topic: e.target.value })} maxLength={40} placeholder="שם הנושא החדש" aria-label="שם הנושא החדש" />
              : <button type="button" className={`${chip(false)} px-3 text-dim`} onClick={() => { setNaming(true); set({ topic: "" }); }}><Plus size={16} aria-hidden /> נושא חדש</button>}
          </div>
        </fieldset>

        <div>
          <label className="field-label" htmlFor="task-notes">תיאור (לא חובה)</label>
          <textarea id="task-notes" className="field h-auto min-h-20 py-2" rows={3} maxLength={5000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </div>

        <footer className="flex flex-wrap items-center gap-2 pt-1">
          <button className="btn-main" disabled={busy || !form.title.trim()}>{busy ? "שומרים…" : existing ? "שמירה" : "הוספת המשימה"}</button>
          <button type="button" className="btn-quiet" onClick={close}>ביטול</button>
          {existing && (
            <span className="ms-auto">
              {confirming ? (
                <button type="button" autoFocus className="btn-danger" onClick={() => { close(); removeTask(existing.id); }}>למחוק לצמיתות?</button>
              ) : (
                <button type="button" className="btn text-late hover:bg-late/10" onClick={() => setConfirming(true)}><Trash2 size={17} aria-hidden /> מחיקה</button>
              )}
            </span>
          )}
        </footer>
      </form>
    </Sheet>
  );
}
