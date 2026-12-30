"use client";

import { Plus, Settings2, Tag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { VIEW, VIEWS, topicColor, topicsOf } from "@/lib/domain";
import { Calendar } from "./calendar";
import { Kanban } from "./kanban";
import { useApp } from "./provider";
import { Todo } from "./todo";
import { VIEW_ICON, topicStyle } from "./ui";

export function SpaceView({ id }: { id: number }) {
  const { spaces, tasks, patchSpace, openTask, openSpace } = useApp();
  const space = spaces.find((s) => s.id === id);
  const [picked, setPicked] = useState<string | null>(null); // null shows everything, "" is tasks without a topic

  if (!space) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-2xl font-extrabold">המרחב הזה לא קיים</h1>
        <Link href="/" className="btn-main mt-5">לדשבורד</Link>
      </div>
    );
  }
  const mine = tasks.filter((t) => t.space_id === id);
  const topics = topicsOf(space, mine);
  const topic = picked === "" || topics.includes(picked ?? "") ? picked : null;
  const visible = topic === null ? mine : mine.filter((t) => t.topic === topic);
  const openIn = (name: string) => mine.filter((t) => t.topic === name && t.status !== "done").length;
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
          <button className="btn-main" onClick={() => openTask({ space_id: id, topic: topic ?? "" })}><Plus size={18} /> משימה חדשה</button>
        </div>
      </header>
      {topics.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label="סינון לפי נושא">
          <Tag size={17} className="text-dim" aria-hidden />
          {[null, ...topics, ...(mine.some((t) => !t.topic) ? [""] : [])].map((name) => {
            const on = name === topic;
            const color = name ? topicColor(space, name) : name === null ? space.color : "#5c6660";
            return (
              <button
                key={name ?? "all"} aria-pressed={on} onClick={() => setPicked(name)}
                className={`h-8 rounded-full border px-3 text-sm font-semibold ${on ? "text-white" : "border-transparent hover:border-current"}`}
                style={on ? { background: color, borderColor: color } : topicStyle(color)}
              >
                {name === null ? "הכול" : name || "בלי נושא"} {name !== null && <span className="tabular-nums opacity-75">{openIn(name)}</span>}
              </button>
            );
          })}
        </div>
      )}
      <Current space={space} tasks={visible} topics={topics} topic={topic} />
    </div>
  );
}
