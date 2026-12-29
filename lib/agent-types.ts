export type Scope = "all" | number;

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface PendingCard {
  id: string;
  count: number;
  /** One line per kind of change, e.g. "עדכון 5 משימות: סטטוס הושלמה". */
  changes: string[];
  titles: string[];
  destructive: boolean;
}

export interface AgentReply {
  reply: string;
  /** What was actually written to the database, if anything. */
  done: string[];
  pending: PendingCard | null;
}
