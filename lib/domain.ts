export const PRIORITIES = ["urgent", "high", "medium", "low"] as const;
export const STATUSES = ["new", "in_progress", "paused", "done"] as const;
export const VIEWS = ["kanban", "todo", "calendar"] as const;

export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];
export type View = (typeof VIEWS)[number];

export interface Space {
  id: number;
  name: string;
  color: string;
  view: View;
  /** Optional sub-groups inside the space, in display order. */
  topics: string[];
}

export interface Task {
  id: number;
  space_id: number;
  title: string;
  topic: string; // one of the space's topics, or ""
  notes: string;
  priority: Priority;
  status: Status;
  due_date: string | null; // YYYY-MM-DD
  completed_on: string | null; // YYYY-MM-DD, Israel time
  position: number;
}

export interface TaskPatch {
  space_id?: number;
  title?: string;
  topic?: string;
  notes?: string;
  priority?: Priority;
  status?: Status;
  due_date?: string | null;
  position?: number;
}

/** One line of the topics editor: a new topic has no `was`, a removed one has no `name`. */
export interface TopicEdit {
  was: string | null;
  name: string | null;
}

export type NewTask = TaskPatch & { space_id: number; title: string };

export interface AppData {
  spaces: Space[];
  tasks: Task[];
  /** Spaces the user switched off on the dashboard. New spaces are visible by default. */
  hiddenSpaceIds: number[];
}

/** One color per priority, used by every view. */
export const PRIORITY: Record<Priority, { label: string; color: string; soft: string; text: string; rank: number }> = {
  urgent: { label: "דחוף", color: "#d92d20", soft: "#fdeceb", text: "#a51d13", rank: 0 },
  high: { label: "גבוהה", color: "#e8780c", soft: "#fdf0e2", text: "#97490a", rank: 1 },
  medium: { label: "בינונית", color: "#2b74d9", soft: "#e8f1fc", text: "#1d539f", rank: 2 },
  low: { label: "נמוכה", color: "#7a8794", soft: "#eef1f3", text: "#4b5763", rank: 3 },
};

export const STATUS: Record<Status, { label: string }> = {
  new: { label: "חדשה" },
  in_progress: { label: "בעבודה" },
  paused: { label: "בהשהייה" },
  done: { label: "הושלמה" },
};

export const VIEW: Record<View, { label: string; hint: string }> = {
  kanban: { label: "קנבן", hint: "עמודות לפי סטטוס, עם גרירה" },
  todo: { label: "רשימת TODO", hint: "רשימה עם וי, לפי נושא ועדיפות" },
  calendar: { label: "לוח שנה", hint: "חודש שלם לפי תאריך יעד" },
};

export const SPACE_COLORS = [
  "#0f8a6d", "#2563c9", "#8b46c1", "#c93a78", "#d1582a", "#b98a00", "#3f8f2f", "#0b8ca3", "#5b5fc7", "#6b7280",
];

// Kept away from the red, orange, blue and gray that mark priorities. Neighbors are far apart on purpose.
const TOPIC_COLORS = ["#8b3fc4", "#0a8a94", "#c62f7d", "#4d8a1f", "#9a6b00", "#4a48c9", "#96492b", "#0e7a4f"];

/** By place in the space's list, so topics that sit together never share a color. */
export function topicColor(space: Space, topic: string) {
  const i = space.topics.indexOf(topic);
  return TOPIC_COLORS[(i < 0 ? space.topics.length : i) % TOPIC_COLORS.length];
}

/** The space's topics, including one that was just typed on a task and isn't in the saved list yet. */
export const topicsOf = (space: Space, tasks: Task[]) => [
  ...new Set([...space.topics, ...tasks.filter((t) => t.space_id === space.id && t.topic).map((t) => t.topic)]),
];

export const byPriority = (a: Task, b: Task) =>
  PRIORITY[a.priority].rank - PRIORITY[b.priority].rank ||
  (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
  a.id - b.id;
