import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isValidSession } from "@/lib/auth";

export function proxy(req: NextRequest) {
  if (isValidSession(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "צריך להתחבר מחדש" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.url));
}

// The icons and manifest stay public: phones fetch them without the session cookie.
export const config = { matcher: ["/((?!login$|api/login$|_next/static|_next/image|icon.svg$|apple-icon.png$|manifest.webmanifest$).*)"] };
