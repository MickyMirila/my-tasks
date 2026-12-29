import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { needsPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  if (!needsPassword()) redirect("/");
  return <LoginForm />;
}
