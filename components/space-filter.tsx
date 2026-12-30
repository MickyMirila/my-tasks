"use client";

import { Check } from "lucide-react";
import { useApp } from "./provider";

/** Chooses which spaces the cross-space screens show. The choice is saved and shared between them. `counts` adds open tasks. */
export function SpaceFilter({ counts }: { counts?: boolean }) {
  const { spaces, tasks, hiddenSpaceIds, setHiddenSpaces } = useApp();
  const shown = spaces.filter((s) => !hiddenSpaceIds.includes(s.id)).length;
  const all = shown === spaces.length;
  const hideAllBut = (id?: number) => setHiddenSpaces(spaces.map((s) => s.id).filter((x) => x !== id));
  // With everything shown, picking a space means "only this one"; from then on each click adds or removes.
  const pick = (id: number) => {
    if (all && spaces.length > 1) hideAllBut(id);
    else setHiddenSpaces(hiddenSpaceIds.includes(id) ? hiddenSpaceIds.filter((x) => x !== id) : [...hiddenSpaceIds, id]);
  };
  const bulk = "h-8 rounded-full px-2 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft disabled:pointer-events-none disabled:text-dim disabled:opacity-50";

  return (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto" role="group" aria-label="מרחבים שמוצגים">
      <span className="me-auto text-sm font-bold text-dim sm:me-1">מציגים:</span>
      {/* Phones get one row that scrolls sideways; from sm up the chips simply wrap. */}
      <div className="order-last -mx-4 flex w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] sm:contents">
        {spaces.map((s) => {
          const on = !hiddenSpaceIds.includes(s.id);
          return (
            <button
              key={s.id} aria-pressed={on} onClick={() => pick(s.id)}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-sm font-semibold whitespace-nowrap transition-colors sm:h-8 ${on ? "bg-panel" : "border-line text-dim hover:bg-panel"}`}
              style={on ? { borderColor: s.color } : undefined}
            >
              <span className="grid size-4 place-items-center rounded-[5px] border-2 text-white" style={{ borderColor: on ? s.color : "#aab3ac", background: on ? s.color : "transparent" }}>
                {on && <Check size={11} strokeWidth={4} aria-hidden />}
              </span>
              {s.name}
              {counts && <span className="font-normal text-dim tabular-nums" title="משימות פתוחות">{tasks.filter((t) => t.space_id === s.id && t.status !== "done").length}</span>}
            </button>
          );
        })}
      </div>
      {spaces.length > 1 && (
        <>
          <button className={bulk} disabled={all} onClick={() => setHiddenSpaces([])}>הצג הכל</button>
          <button className={bulk} disabled={shown === 0} onClick={() => hideAllBut()}>נקה הכל</button>
        </>
      )}
    </div>
  );
}

export function NoSpacesShown() {
  return <p className="mt-10 rounded-xl border border-dashed border-line py-12 text-center text-dim">לא נבחרו מרחבים. לחיצה על מרחב למעלה תציג אותו כאן.</p>;
}
