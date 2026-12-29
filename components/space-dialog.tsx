"use client";

import { Check, Trash2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { SPACE_COLORS, VIEW, VIEWS } from "@/lib/domain";
import { useApp } from "./provider";
import { Sheet, VIEW_ICON } from "./ui";

export function SpaceDialog({ id }: { id?: number }) {
  const { spaces, tasks, addSpace, patchSpace, removeSpace, openSpace } = useApp();
  const router = useRouter();
  const path = usePathname();
  const existing = spaces.find((s) => s.id === id);
  const unused = SPACE_COLORS.find((c) => !spaces.some((s) => s.color === c)) ?? SPACE_COLORS[0];
  const [form, setForm] = useState({ name: existing?.name ?? "", color: existing?.color ?? unused, view: existing?.view ?? ("kanban" as const) });
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const close = () => openSpace(null);
  const count = tasks.filter((t) => t.space_id === id).length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    const input = { ...form, name: form.name.trim() };
    if (existing) {
      if (await patchSpace(existing.id, input)) return close();
    } else {
      const space = await addSpace(input);
      if (space) {
        close();
        return router.push(`/space/${space.id}`);
      }
    }
    setBusy(false);
  }

  function remove() {
    close();
    if (path === `/space/${id}`) router.push("/");
    removeSpace(id!);
  }

  return (
    <Sheet title={existing ? "הגדרות המרחב" : "מרחב חדש"} onClose={close}>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <label className="field-label" htmlFor="space-name">שם</label>
          <input id="space-name" className="field text-lg font-semibold" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={40} required data-autofocus={existing ? undefined : ""} placeholder="למשל: לקוחות, חתונה, כושר" />
        </div>

        <fieldset>
          <legend className="field-label">צבע</legend>
          <div className="flex flex-wrap gap-2">
            {SPACE_COLORS.map((c, i) => (
              <button key={c} type="button" aria-label={`צבע ${i + 1}`} aria-pressed={form.color === c} onClick={() => setForm({ ...form, color: c })} className="grid size-10 place-items-center rounded-lg text-white" style={{ background: c }}>
                {form.color === c && <Check size={20} strokeWidth={3} aria-hidden />}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="field-label">תצוגה (אפשר להחליף בכל רגע)</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {VIEWS.map((v) => {
              const Icon = VIEW_ICON[v];
              const on = form.view === v;
              return (
                <button
                  key={v} type="button" aria-pressed={on} onClick={() => setForm({ ...form, view: v })}
                  className={`rounded-xl border-2 p-3 text-start ${on ? "bg-page" : "border-line hover:bg-page"}`} style={on ? { borderColor: form.color } : undefined}
                >
                  <Icon size={22} style={{ color: form.color }} aria-hidden />
                  <span className="mt-1.5 block font-bold">{VIEW[v].label}</span>
                  <span className="block text-sm leading-snug text-dim">{VIEW[v].hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <footer className="flex flex-wrap items-center gap-2 pt-1">
          <button className="btn-main" disabled={busy || !form.name.trim()}>{busy ? "שומרים…" : existing ? "שמירה" : "יצירת המרחב"}</button>
          <button type="button" className="btn-quiet" onClick={close}>ביטול</button>
          {existing && (
            <span className="ms-auto">
              {confirming ? (
                <button type="button" autoFocus className="btn-danger" onClick={remove}>{count ? `למחוק עם ${count === 1 ? "משימה אחת" : `${count} משימות`}?` : "למחוק את המרחב?"}</button>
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
