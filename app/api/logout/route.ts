import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth";
import { respond } from "@/lib/http";

export const POST = () =>
  respond(async () => {
    (await cookies()).delete(SESSION_COOKIE);
  }, { public: true });
