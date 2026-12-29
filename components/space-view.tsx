"use client";

import { Plus, Settings2 } from "lucide-react";
import Link from "next/link";
import { VIEW, VIEWS } from "@/lib/domain";
import { Calendar } from "./calendar";
import { Kanban } from "./kanban";
import { useApp } from "./provider";
import { Todo } from "./todo";
import { VIEW_ICON } from "./ui";

export function SpaceView({ id }: { id: number }) {
  const { spaces, tasks, patchSpace, openTask, openSpace } = useApp();
  const space = spaces.find((s) => s.id === id);

  if (!space) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-2xl font-extrabold">המרחב הזה לא קיים</h1>
        <Link href="/" className="btn-main mt-5">לדשבורד</Link>
      </div>
    );
  }
  const Current = { kanban: Kanban, todo: Todo, calendar: Calendar }[space.view];

  return (
    <div className={space.view === "todo" ? "mx-auto max-w-4xl" : ""}>
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="flex min-w-0 items-center gap-3 text-3xl font-extrabold">
          <span className="h-8 w-2 shrink-0 rounded-full" style={{ background: space.color }} aria-hidden />
          <span className="truncate">{space.name}</span>
        </h1>
        <button className="icon-btn -ms-3" onClick={() => openSpace({ id })} aria-label="הגדרות המרחב"><Settings2 size={19} /></button>
        <div className="ms-auto flex flex-wrap items-center gap-3">
          <div className="flex rounded-lg border border-line bg-panel p-0.5" role="group" aria-label="תצוגה">
            {VIEWS.map((v) => {
              const Icon = VIEW_ICON[v];
              const on = v === space.view;
              return (
                <button
                  key={v} aria-pressed={on} onClick={() => on || patchSpace(id, { view: v })} title={VIEW[v].label}
                  className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-[15px] font-semibold ${on ? "text-white" : "text-dim hover:bg-page"}`}
                  style={on ? { background: space.color } : undefined}
                >
                  <Icon size={17} aria-hidden /> <span className="max-sm:sr-only">{VIEW[v].label}</span>
                </button>
              );
            })}
          </div>
          <button className="btn-main" onClick={() => openTask({ space_id: id })}><Plus size={18} /> משימה חדשה</button>
        </div>
      </header>
      <Current key={space.id} space={space} tasks={tasks.filter((t) => t.space_id === id)} />
    </div>
  );
}
