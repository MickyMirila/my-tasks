"use client";

import { ArrowUp, Bot, Check, ChevronDown, Eraser, Layers, TriangleAlert, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import type { AgentReply, ChatTurn, PendingCard, Scope } from "@/lib/agent-types";
import { api, useApp } from "./provider";

interface Message extends ChatTurn {
  id: number;
  done?: string[];
  pending?: PendingCard;
  outcome?: "approved" | "declined";
  failed?: boolean;
}

const STORAGE = "mytasks-chat";
const YES = /^(כן|מאשרת?|אישור|בטח|yes|ok)[.!\s]*$/i;
const NO = /^(לא|לא מאשרת?|ביטול|בטל|בטלי|no)[.!\s]*$/i;

export function Chat({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const { spaces, refresh } = useApp();
  const path = usePathname();
  const pageScope: Scope = path.startsWith("/space/") ? Number(path.split("/")[2]) : "all";
  const [picked, setPicked] = useState<Scope>(pageScope);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // Moving between pages re-selects the matching scope; a manual choice lasts until then.
  useEffect(() => setPicked(pageScope), [pageScope]);
  const scope: Scope = picked !== "all" && spaces.some((s) => s.id === picked) ? picked : "all";

  useEffect(() => {
    try {
      const saved: Message[] = JSON.parse(sessionStorage.getItem(STORAGE) ?? "[]");
      nextId.current = Math.max(0, ...saved.map((m) => m.id)) + 1;
      setMessages(saved);
    } catch { /* a broken cache just means an empty chat */ }
  }, []);
  useEffect(() => {
    if (messages.length) sessionStorage.setItem(STORAGE, JSON.stringify(messages.slice(-60)));
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  const waiting = messages.find((m) => m.pending && !m.outcome);
  const add = (m: Omit<Message, "id">) => setMessages((all) => [...all, { ...m, id: nextId.current++ }]);

  async function resolve(message: Message, approve: boolean, typed?: string) {
    if (busy) return;
    setBusy(true);
    if (typed) add({ role: "user", content: typed });
    try {
      const r = await api<{ reply: string; changed: boolean }>("POST", "/api/agent/confirm", { id: message.pending!.id, approve });
      if (r.changed) await refresh();
      setMessages((all) => all.map((m) => (m.id === message.id ? { ...m, outcome: approve ? "approved" : "declined" } : m)));
      add({ role: "assistant", content: r.reply });
    } catch (e) {
      add({ role: "assistant", content: (e as Error).message, failed: true });
    }
    setBusy(false);
  }

  async function send(raw: string) {
    const content = raw.trim();
    if (!content || busy) return;
    setDraft("");
    if (waiting && YES.test(content)) return resolve(waiting, true, content);
    if (waiting && NO.test(content)) return resolve(waiting, false, content);

    setBusy(true);
    if (waiting) {
      // A new request replaces the one that was waiting.
      await api("POST", "/api/agent/confirm", { id: waiting.pending!.id, approve: false }).catch(() => {});
      setMessages((all) => all.map((m) => (m.id === waiting.id ? { ...m, outcome: "declined" } : m)));
    }
    const history = messages.filter((m) => !m.failed).map((m) => ({
      role: m.role,
      content: m.pending ? `${m.content}\n(${m.outcome === "approved" ? "המשתמש אישר" : "לא אושר, דבר לא השתנה"})` : m.content,
    }));
    add({ role: "user", content });
    try {
      const r = await api<AgentReply>("POST", "/api/agent", { messages: [...history, { role: "user", content }], scope });
      if (r.done.length) await refresh();
      add({ role: "assistant", content: r.reply, done: r.done, pending: r.pending ?? undefined });
    } catch (e) {
      add({ role: "assistant", content: (e as Error).message, failed: true });
    }
    setBusy(false);
    input.current?.focus();
  }

  function clear() {
    if (waiting) api("POST", "/api/agent/confirm", { id: waiting.pending!.id, approve: false }).catch(() => {});
    setMessages([]);
    sessionStorage.removeItem(STORAGE);
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)} aria-haspopup="dialog"
        className="fixed right-4 bottom-5 z-30 flex h-14 items-center gap-2.5 rounded-full bg-brand ps-4 pe-6 text-lg font-bold text-white shadow-lift transition-transform hover:scale-[1.03]"
      >
        <Bot size={25} aria-hidden /> שיחה עם הסוכן
        {waiting && <span className="absolute -top-1 -right-1 size-4 rounded-full border-2 border-page bg-[#e8780c]" aria-label="יש פעולה שמחכה לאישור" />}
      </button>
    );
  }

  return (
    <section
      role="dialog" aria-label="שיחה עם הסוכן" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
      className="rise fixed inset-0 z-40 flex flex-col overflow-hidden bg-panel shadow-lift sm:inset-auto sm:right-4 sm:bottom-4 sm:h-[min(46rem,calc(100dvh-2rem))] sm:w-[25.5rem] sm:rounded-2xl sm:border sm:border-line lg:right-[17rem]"
    >
      <header className="bg-brand px-4 pt-3 pb-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-full bg-white/15"><Bot size={23} aria-hidden /></span>
          <h2 className="flex-1 text-lg font-bold">הסוכן שלך</h2>
          {messages.length > 0 && <button className="grid size-10 place-items-center rounded-lg hover:bg-white/15" onClick={clear} aria-label="שיחה חדשה" title="שיחה חדשה"><Eraser size={19} /></button>}
          <button className="grid size-10 place-items-center rounded-lg hover:bg-white/15" onClick={() => setOpen(false)} aria-label="סגירת הצ'אט"><X size={21} /></button>
        </div>
        <ScopePicker scope={scope} onPick={setPicked} disabled={busy} />
      </header>

      <div ref={list} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-page px-3 py-4" aria-live="polite">
        {!messages.length && <Welcome scope={scope} onAsk={send} />}
        {messages.map((m) => <Bubble key={m.id} message={m} busy={busy} onResolve={(ok) => resolve(m, ok)} />)}
        {busy && (
          <div className="flex w-fit items-center gap-1.5 rounded-2xl rounded-ss-md border border-line bg-panel px-4 py-3.5" role="status" aria-label="הסוכן עובד">
            {[0, 0.15, 0.3].map((d) => <span key={d} className="blink size-2 rounded-full bg-brand" style={{ animationDelay: `${d}s` }} />)}
          </div>
        )}
      </div>

      <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <textarea
          ref={input} value={draft} rows={1} maxLength={4000} aria-label="הודעה לסוכן" placeholder={waiting ? "כן, לא, או בקשה אחרת" : "מה לעשות?"}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); }
          }}
          className="field h-auto max-h-32 min-h-11 resize-none py-2.5 [field-sizing:content]"
        />
        <button className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand text-white disabled:opacity-40" disabled={busy || !draft.trim()} aria-label="שליחה"><ArrowUp size={21} /></button>
      </form>
    </section>
  );
}

function ScopePicker({ scope, onPick, disabled }: { scope: Scope; onPick: (s: Scope) => void; disabled: boolean }) {
  const { spaces } = useApp();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = spaces.find((s) => s.id === scope);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const options: { value: Scope; label: string; color?: string }[] = [
    { value: "all", label: "כל המרחבים" },
    ...spaces.map((s) => ({ value: s.id, label: s.name, color: s.color })),
  ];
  const mark = (color?: string) => color ? <span className="size-3 rounded-[4px]" style={{ background: color }} aria-hidden /> : <Layers size={16} className="text-dim" aria-hidden />;

  return (
    <div ref={root} className="relative mt-3" onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); } }}>
      <button
        type="button" disabled={disabled} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}
        className="flex h-10 w-full items-center gap-2 rounded-lg bg-panel px-3 text-ink"
      >
        <span className="text-dim">עובד על:</span> {mark(current?.color)}
        <strong className="min-w-0 flex-1 truncate text-start">{current?.name ?? "כל המרחבים"}</strong>
        <ChevronDown size={18} className="text-dim" aria-hidden />
      </button>
      {open && (
        <ul className="rise absolute inset-x-0 top-11 z-10 max-h-64 overflow-y-auto rounded-lg border border-line bg-panel p-1 text-ink shadow-lift">
          {options.map((o) => (
            <li key={o.value}>
              <button type="button" aria-pressed={o.value === scope} onClick={() => { onPick(o.value); setOpen(false); }} className="flex h-10 w-full items-center gap-2.5 rounded-md px-2.5 text-start font-semibold hover:bg-page">
                {mark(o.color)} <span className="flex-1 truncate">{o.label}</span> {o.value === scope && <Check size={17} className="text-brand" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Welcome({ scope, onAsk }: { scope: Scope; onAsk: (s: string) => void }) {
  const ideas = [
    "מה המשימות הכי חשובות עכשיו?",
    "תדחה את כל מה שבאיחור למחר",
    scope === "all" ? "תוסיף לבית: לקנות חלב, להתקשר לסבתא מחר" : "תוסיף: לקנות חלב, להתקשר לסבתא מחר",
    "תסכם לי את המצב",
  ];
  return (
    <div className="px-1 pt-2">
      <p className="text-lg font-bold">במה אפשר לעזור?</p>
      <p className="text-dim">אפשר לשאול על המשימות, או לבקש להוסיף, לעדכן ולמחוק. לפני מחיקה או שינוי של יותר מ-3 משימות תופיע כאן בקשת אישור.</p>
      <div className="mt-4 space-y-2">
        {ideas.map((t) => <button key={t} onClick={() => onAsk(t)} className="block w-full rounded-xl border border-line bg-panel px-3.5 py-2.5 text-start font-semibold hover:border-brand">{t}</button>)}
      </div>
    </div>
  );
}

function Bubble({ message: m, busy, onResolve }: { message: Message; busy: boolean; onResolve: (approve: boolean) => void }) {
  if (m.role === "user") return <p className="rise ms-auto w-fit max-w-[85%] rounded-2xl rounded-se-md bg-brand px-3.5 py-2.5 break-words whitespace-pre-wrap text-white">{m.content}</p>;
  return (
    <div className="rise w-fit max-w-[92%] space-y-2">
      <div className={`rounded-2xl rounded-ss-md border bg-panel px-3.5 py-2.5 break-words ${m.failed ? "border-late/40 text-late" : "border-line"}`}><RichText text={m.content} /></div>
      {m.done?.map((d, i) => <p key={i} className="flex items-center gap-1.5 ps-1 text-sm font-bold text-brand"><Check size={16} strokeWidth={3} aria-hidden /> {d}</p>)}
      {m.pending && <Approval card={m.pending} outcome={m.outcome} busy={busy} onResolve={onResolve} />}
    </div>
  );
}

function Approval({ card, outcome, busy, onResolve }: { card: PendingCard; outcome?: Message["outcome"]; busy: boolean; onResolve: (approve: boolean) => void }) {
  return (
    <div className="rounded-xl border-2 border-[#e8780c]/50 bg-panel p-3.5">
      <p className="flex items-center gap-2 font-bold"><TriangleAlert size={18} className="text-[#c4620a]" aria-hidden />{card.count === 1 ? "משימה אחת תשתנה" : `${card.count} משימות ישתנו`}</p>
      <ul className="mt-1">{card.changes.map((c, i) => <li key={i}>{c}</li>)}</ul>
      <details className="mt-1 text-sm text-dim" open={card.titles.length <= 5}>
        <summary className="cursor-pointer font-semibold">אילו משימות?</summary>
        <ul className="mt-1 max-h-40 list-disc space-y-0.5 overflow-y-auto ps-5">{card.titles.map((t, i) => <li key={i}>{t}</li>)}</ul>
      </details>
      {outcome ? (
        <p className="mt-3 font-bold text-dim">{outcome === "approved" ? "אושר" : "לא אושר"}</p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className={card.destructive ? "btn-danger" : "btn-main"} disabled={busy} onClick={() => onResolve(true)}>מאשר</button>
          <button className="btn-quiet" disabled={busy} onClick={() => onResolve(false)}>לא מאשר</button>
        </div>
      )}
    </div>
  );
}

/** Renders the small markdown subset the agent is told to use: lines, "- " bullets and **bold**. */
function RichText({ text }: { text: string }) {
  const inline = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>));
  return text.split("\n").filter((l) => l.trim()).map((line, i) => {
    const bullet = line.match(/^\s*(?:[-•*]|(\d+)[.)])\s+(.*)$/);
    return bullet ? (
      <p key={i} className="mt-1 flex gap-2"><span className="font-bold text-brand" aria-hidden>{bullet[1] ? `${bullet[1]}.` : "•"}</span><span className="min-w-0">{inline(bullet[2])}</span></p>
    ) : <p key={i} className={i ? "mt-1.5" : ""}>{inline(line)}</p>;
  });
}
