import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, createSession, isPassword, recordFailure, tooManyFailures } from "@/lib/auth";
import { readBody, respond } from "@/lib/http";
import { UserError } from "@/lib/store";

export const POST = (req: Request) =>
  respond(async () => {
    const { password } = await readBody(req);
    const ip = req.headers.get("x-real-ip") ?? "unknown";
    if (await tooManyFailures(ip)) throw new UserError("יותר מדי ניסיונות. אפשר לנסות שוב בעוד רבע שעה.", 429);
    if (typeof password !== "string" || !isPassword(password)) {
      await recordFailure(ip);
      throw new UserError("הסיסמה לא נכונה", 401);
    }
    (await cookies()).set(SESSION_COOKIE, createSession(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_DAYS * 86_400,
    });
  }, { public: true });
