"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { today as todayIso } from "@/lib/dates";
import type { AppData, NewTask, Space, Status, Task, TaskPatch, TopicEdit, View } from "@/lib/domain";

export type SpaceInput = { name: string; color: string; view: View; topics?: TopicEdit[] };
export type TaskDialogState = { id: number } | { space_id?: number; due_date?: string; status?: Status; topic?: string };
export type SpaceDialogState = { id?: number };

interface AppState extends AppData {
  today: string;
  error: string;
  dismissError: () => void;
  refresh: () => Promise<void>;
  addTask: (t: NewTask) => Promise<boolean>;
  patchTask: (id: number, patch: TaskPatch) => Promise<boolean>;
  removeTask: (id: number) => Promise<boolean>;
  addSpace: (s: SpaceInput) => Promise<Space | null>;
  patchSpace: (id: number, patch: Partial<SpaceInput>) => Promise<boolean>;
  removeSpace: (id: number) => Promise<boolean>;
  setHiddenSpaces: (ids: number[]) => void;
  taskDialog: TaskDialogState | null;
  openTask: (s: TaskDialogState | null) => void;
  spaceDialog: SpaceDialogState | null;
  openSpace: (s: SpaceDialogState | null) => void;
}

const Context = createContext<AppState | null>(null);

export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}

export async function api<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("אין חיבור לשרת. אפשר לנסות שוב.");
  }
  if (res.status === 401) window.location.assign("/login");
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new Error(data?.error ?? "משהו השתבש. אפשר לנסות שוב.");
  return data as T;
}

export function AppProvider({ initial, children }: { initial: AppData; children: React.ReactNode }) {
  const [data, setData] = useState(initial);
  const [today, setToday] = useState(todayIso);
  const [error, setError] = useState("");
  const [taskDialog, openTask] = useState<TaskDialogState | null>(null);
  const [spaceDialog, openSpace] = useState<SpaceDialogState | null>(null);
  // Counts local writes, so a refresh that overlaps one is fetched again instead of overwriting it.
  const writes = useRef(0);

  const refresh = useCallback(async () => {
    let before: number;
    let fresh: AppData;
    do {
      before = writes.current;
      fresh = await api<AppData>("GET", "/api/data");
    } while (before !== writes.current);
    setData(fresh);
  }, []);

  /** Applies a change on screen first, then saves it; on failure reloads the real state. */
  const save = useCallback(async <T,>(optimistic: ((d: AppData) => AppData) | null, request: () => Promise<T>, settle?: (d: AppData, result: T) => AppData) => {
    writes.current++;
    if (optimistic) setData(optimistic);
    try {
      const result = await request();
      writes.current++;
      if (settle) setData((d) => settle(d, result));
      return result;
    } catch (e) {
      setError((e as Error).message);
      refresh().catch(() => {});
      return null;
    }
  }, [refresh]);

  useEffect(() => {
    const sync = () => {
      if (document.visibilityState !== "visible") return;
      setToday(todayIso());
      refresh().catch(() => {});
    };
    document.addEventListener("visibilitychange", sync);
    const timer = setInterval(() => setToday(todayIso()), 60_000);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(""), 7000);
    return () => clearTimeout(timer);
  }, [error]);

  const value = useMemo<AppState>(() => {
    const replaceTask = (d: AppData, task: Task) => ({ ...d, tasks: d.tasks.map((t) => (t.id === task.id ? task : t)) });
    return {
      ...data, today, error, refresh, taskDialog, openTask, spaceDialog, openSpace,
      dismissError: () => setError(""),
      addTask: async (t) =>
        (await save(null, () => api<Task>("POST", "/api/tasks", t), (d, task) => ({ ...d, tasks: [...d.tasks, task] }))) !== null,
      patchTask: async (id, patch) =>
        (await save(
          (d) => {
            const end = Math.max(0, ...d.tasks.map((t) => t.position)) + 1;
            return {
              ...d,
              tasks: d.tasks.map((t) => {
                if (t.id !== id) return t;
                const moved = patch.status !== undefined || patch.space_id !== undefined;
                const next = { ...t, ...patch, position: patch.position ?? (moved ? end : t.position) };
                if (next.space_id !== t.space_id && patch.topic === undefined) next.topic = "";
                if (patch.status) next.completed_on = patch.status === "done" ? (t.completed_on ?? todayIso()) : null;
                return next;
              }),
            };
          },
          () => api<Task>("PATCH", `/api/tasks/${id}`, patch),
          replaceTask,
        )) !== null,
      removeTask: async (id) =>
        (await save((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }), () => api("DELETE", `/api/tasks/${id}`))) !== null,
      addSpace: (s) => save(null, () => api<Space>("POST", "/api/spaces", s), (d, space) => ({ ...d, spaces: [...d.spaces, space] })),
      patchSpace: async (id, { topics, ...patch }) => {
        const saved = await save(
          (d) => ({ ...d, spaces: d.spaces.map((s) => (s.id === id ? { ...s, ...patch } : s)) }),
          () => api("PATCH", `/api/spaces/${id}`, { ...patch, topics }),
        );
        // Renaming a topic changes its tasks too, so load them again.
        if (saved && topics) await refresh().catch(() => {});
        return saved !== null;
      },
      removeSpace: async (id) =>
        (await save(
          (d) => ({ ...d, spaces: d.spaces.filter((s) => s.id !== id), tasks: d.tasks.filter((t) => t.space_id !== id) }),
          () => api("DELETE", `/api/spaces/${id}`),
        )) !== null,
      setHiddenSpaces: (hiddenSpaceIds) =>
        void save((d) => ({ ...d, hiddenSpaceIds }), () => api("PUT", "/api/settings", { hiddenSpaceIds })),
    };
  }, [data, today, error, refresh, save, taskDialog, spaceDialog]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
