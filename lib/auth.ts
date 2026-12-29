import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./db";

export const SESSION_COOKIE = "mytasks_session";
export const SESSION_DAYS = 30;
const MAX_FAILURES = 10;

/** The password is optional: without APP_PASSWORD the app is open to anyone with the link. */
export const needsPassword = () => Boolean(process.env.APP_PASSWORD);

const digest = (s: string) => createHash("sha256").update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

function sign(value: string) {
  const { APP_PASSWORD, DATABASE_URL } = process.env;
  if (!APP_PASSWORD || !DATABASE_URL) throw new Error("APP_PASSWORD and DATABASE_URL must be set");
  // Tied to the password, so changing it signs everyone out.
  return createHmac("sha256", `${DATABASE_URL}\n${APP_PASSWORD}`).update(value).digest("base64url");
}

export function createSession(now = Date.now()) {
  const expires = String(now + SESSION_DAYS * 86_400_000);
  return `${expires}.${sign(expires)}`;
}

export function isValidSession(cookie: string | undefined, now = Date.now()) {
  if (!needsPassword()) return true;
  const [expires, signature] = (cookie ?? "").split(".");
  return Boolean(expires && signature) && same(signature, sign(expires)) && Number(expires) > now;
}

export const isPassword = (input: string) => needsPassword() && same(input, process.env.APP_PASSWORD!);

export async function tooManyFailures(ip: string) {
  await db.query("DELETE FROM mytasks_login_failures WHERE at < now() - interval '15 minutes'");
  const [row] = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM mytasks_login_failures WHERE ip = $1", [ip]);
  return row.n >= MAX_FAILURES;
}

export const recordFailure = (ip: string) => db.query("INSERT INTO mytasks_login_failures (ip) VALUES ($1)", [ip]);
