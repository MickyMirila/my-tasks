import OpenAI from "openai";
import { runAgent } from "@/lib/agent";
import type { ChatTurn } from "@/lib/agent-types";
import { readBody, respond } from "@/lib/http";
import { UserError } from "@/lib/store";

export const maxDuration = 60;

const MAX_TURNS = 16;
const MAX_CHARS = 4000;

function readHistory(raw: unknown): ChatTurn[] {
  const valid = (m: ChatTurn) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim();
  if (!Array.isArray(raw) || !raw.length || !raw.every(valid) || raw.at(-1).role !== "user") throw new UserError("אין הודעה לשליחה");
  if (raw.at(-1).content.length > MAX_CHARS) throw new UserError("ההודעה ארוכה מדי");
  return raw.slice(-MAX_TURNS).map((m: ChatTurn) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
}

export const POST = (req: Request) =>
  respond(async () => {
    const body = await readBody(req);
    if (body.scope !== "all" && !Number.isInteger(body.scope)) throw new UserError("לא נבחר על מה הסוכן עובד");
    try {
      return await runAgent(readHistory(body.messages), body.scope as "all" | number);
    } catch (e) {
      if (!(e instanceof OpenAI.APIError)) throw e;
      console.error("openai error", e.status, e.code, e.message);
      if (e.status === 401) throw new UserError("מפתח ה-OpenAI לא תקין או חסר", 502);
      if (e.code === "insufficient_quota") throw new UserError("נגמרה המכסה בחשבון ה-OpenAI", 502);
      if (e.status === 429) throw new UserError("הסוכן עמוס כרגע. אפשר לנסות שוב בעוד דקה.", 502);
      throw new UserError("הסוכן לא זמין כרגע. שום דבר לא השתנה.", 502);
    }
  });
