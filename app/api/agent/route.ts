import OpenAI from "openai";
import { runAgent } from "@/lib/agent";
import type { ChatTurn } from "@/lib/agent-types";
import { needsPassword } from "@/lib/auth";
import { readBody, respond } from "@/lib/http";
import { UserError, countAgentRequest } from "@/lib/store";

export const maxDuration = 60;

const MAX_TURNS = 16;
const MAX_CHARS = 4000;
/** Without a password anyone with the link can use the agent, so cap what it can cost. */
const OPEN_DAILY_LIMIT = 200;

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
    const history = readHistory(body.messages);
    if (!process.env.OPENROUTER_API_KEY) throw new UserError("חסר מפתח OpenRouter בשרת", 502);
    if (!needsPassword() && (await countAgentRequest()) > OPEN_DAILY_LIMIT) {
      throw new UserError("הסוכן הגיע למכסת הבקשות היומית. אפשר להמשיך מחר.", 429);
    }
    try {
      return await runAgent(history, body.scope as "all" | number);
    } catch (e) {
      if (!(e instanceof OpenAI.APIError)) throw e;
      console.error("openrouter error", e.status, e.code, e.message);
      if (e.status === 401) throw new UserError("מפתח ה-OpenRouter לא תקין", 502);
      if (e.status === 402) throw new UserError("נגמר הקרדיט בחשבון ה-OpenRouter", 502);
      if (e.status === 429) throw new UserError("הסוכן עמוס כרגע. אפשר לנסות שוב בעוד דקה.", 502);
      throw new UserError("הסוכן לא זמין כרגע. שום דבר לא השתנה.", 502);
    }
  });
