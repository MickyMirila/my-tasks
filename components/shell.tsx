"use client";

import { CalendarRange, LayoutDashboard, LogOut, Menu, Plus, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Chat } from "./chat";
import { useApp } from "./provider";
import { SpaceDialog } from "./space-dialog";
import { TaskDialog } from "./task-dialog";
import { Logo, VIEW_ICON } from "./ui";

export function Shell({ canLogout, children }: { canLogout: boolean; children: React.ReactNode }) {
  const { error, dismissError, taskDialog, spaceDialog } = useApp();
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [chat, setChat] = useState(false);
  useEffect(() => setMenu(false), [path]);

  return (
    <div className="min-h-dvh lg:ps-64">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-page px-4 py-2 lg:hidden">
        <Link href="/" onClick={() => setMenu(false)} className="rounded-lg" aria-label="המשימות שלי, לדשבורד"><Logo /></Link>
        <button className="icon-btn" onClick={() => setMenu(true)} aria-label="פתיחת תפריט"><Menu size={22} /></button>
      </header>

      {menu && <div className="fixed inset-0 z-30 bg-ink/45 lg:hidden" onClick={() => setMenu(false)} />}
      <aside className={`fixed inset-y-0 start-0 z-30 flex w-64 flex-col border-e border-line bg-panel px-3 pt-5 transition-transform lg:visible lg:translate-x-0 ${menu ? "" : "invisible translate-x-full"}`}>
        <div className="flex items-center justify-between px-2">
          <Link href="/" onClick={() => setMenu(false)} className="rounded-lg" aria-label="המשימות שלי, לדשבורד"><Logo /></Link>
          <button className="icon-btn lg:hidden" onClick={() => setMenu(false)} aria-label="סגירת תפריט"><X size={20} /></button>
        </div>
        <Nav path={path} canLogout={canLogout} />
      </aside>

      {/* On wide screens the open chat pushes the page aside, so changes stay visible. */}
      <main className={`px-4 pt-5 pb-28 sm:px-7 sm:pt-7 ${chat ? "xl:ps-[29rem]" : ""}`}>{children}</main>

      <Chat open={chat} setOpen={setChat} />
      {taskDialog && <TaskDialog key={JSON.stringify(taskDialog)} state={taskDialog} />}
      {spaceDialog && <SpaceDialog key={spaceDialog.id ?? "new"} id={spaceDialog.id} />}
      {error && (
        <div role="alert" className="rise fixed inset-x-4 top-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-ink py-2 ps-4 pe-2 text-white shadow-lift">
          {error}
          <button className="grid size-9 place-items-center rounded-lg hover:bg-white/15" onClick={dismissError} aria-label="סגירת ההודעה"><X size={18} /></button>
        </div>
      )}
    </div>
  );
}

function Nav({ path, canLogout }: { path: string; canLogout: boolean }) {
  const { spaces, tasks, openSpace } = useApp();
  const item = (active: boolean) =>
    `flex h-11 items-center gap-3 rounded-lg px-3 text-base transition-colors ${active ? "bg-brand-soft font-bold" : "hover:bg-page"}`;

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <>
      <nav className="mt-6 min-h-0 flex-1 overflow-y-auto" aria-label="ניווט ראשי">
        <Link href="/" className={item(path === "/")} aria-current={path === "/" ? "page" : undefined}>
          <LayoutDashboard size={19} aria-hidden /> דשבורד
        </Link>
        <Link href="/days" className={`mt-0.5 ${item(path === "/days")}`} aria-current={path === "/days" ? "page" : undefined}>
          <CalendarRange size={19} aria-hidden /> לוח ימים
        </Link>
        <div className="mt-5 mb-1 flex items-center justify-between ps-3">
          <h2 className="text-sm font-bold text-dim">מרחבים</h2>
          <button className="icon-btn" onClick={() => openSpace({})} aria-label="מרחב חדש"><Plus size={19} /></button>
        </div>
        <ul className="space-y-0.5">
          {spaces.map((s) => {
            const Icon = VIEW_ICON[s.view];
            const active = path === `/space/${s.id}`;
            const open = tasks.filter((t) => t.space_id === s.id && t.status !== "done").length;
            return (
              <li key={s.id}>
                <Link href={`/space/${s.id}`} className={item(active)} aria-current={active ? "page" : undefined}>
                  <Icon size={19} style={{ color: s.color }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="text-sm font-normal text-dim tabular-nums" aria-label={`${open} פתוחות`}>{open}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {/* The bottom gap is where the agent button sits. */}
      <div className="h-34 shrink-0">
        {canLogout && (
          <button className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-dim hover:bg-page" onClick={logout}>
            <LogOut size={18} aria-hidden /> יציאה
          </button>
        )}
      </div>
    </>
  );
}
