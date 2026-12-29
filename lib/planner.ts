import { addDays } from "./dates";
import { byPriority, type Task } from "./domain";

export const PLANNER_DAYS = 7;

export interface Plan {
  days: { date: string; tasks: Task[] }[];
  /** Open tasks past their date that are not already visible in one of the days. */
  late: Task[];
  undated: Task[];
}

/** Splits tasks into consecutive days from `start`. Every task lands in one place at most. */
export function planDays(tasks: Task[], start: string, today: string): Plan {
  const dates = Array.from({ length: PLANNER_DAYS }, (_, i) => addDays(start, i));
  const isOpen = (t: Task) => t.status !== "done";
  return {
    days: dates.map((date) => ({
      date,
      tasks: tasks.filter((t) => t.due_date === date).sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || byPriority(a, b)),
    })),
    late: tasks
      .filter((t) => isOpen(t) && t.due_date !== null && t.due_date < today && !dates.includes(t.due_date))
      .sort((a, b) => a.due_date!.localeCompare(b.due_date!) || byPriority(a, b)),
    undated: tasks.filter((t) => isOpen(t) && t.due_date === null).sort(byPriority),
  };
}
