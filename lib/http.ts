import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, isValidSession } from "./auth";
import { UserError } from "./store";

type Body = Record<string, unknown>;

export async function readBody(req: Request): Promise<Body> {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new UserError("בקשה לא תקינה");
  return body as Body;
}

export function readId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new UserError("מזהה לא תקין");
  return id;
}

/**
 * Runs a handler; user errors keep their message, anything else is logged and hidden.
 * The session is checked here as well as in proxy.ts, so no route depends on the matcher alone.
 */
export async function respond(fn: () => Promise<unknown>, opts: { public?: boolean } = {}) {
  try {
    if (!opts.public && !isValidSession((await cookies()).get(SESSION_COOKIE)?.value)) {
      throw new UserError("צריך להתחבר מחדש", 401);
    }
    return NextResponse.json((await fn()) ?? { ok: true });
  } catch (e) {
    if (e instanceof UserError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "משהו השתבש בשרת. אפשר לנסות שוב." }, { status: 500 });
  }
}
