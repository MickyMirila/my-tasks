import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppProvider } from "@/components/provider";
import { Shell } from "@/components/shell";
import { SESSION_COOKIE, isValidSession, needsPassword } from "@/lib/auth";
import { loadAppData } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isValidSession((await cookies()).get(SESSION_COOKIE)?.value)) redirect("/login");
  return (
    <AppProvider initial={await loadAppData()}>
      <Shell canLogout={needsPassword()}>{children}</Shell>
    </AppProvider>
  );
}
