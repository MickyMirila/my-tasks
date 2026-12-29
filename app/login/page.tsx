"use client";

import { useState } from "react";
import { Logo } from "@/components/ui";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get("password");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) return window.location.assign("/");
      setError((await res.json()).error);
    } catch {
      setError("אין חיבור לשרת. אפשר לנסות שוב.");
    }
    setBusy(false);
  }

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-panel p-7 shadow-card">
        <Logo />
        <label htmlFor="password" className="field-label mt-7">סיסמה</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus className="field" aria-describedby="login-error" />
        <p id="login-error" role="alert" className="min-h-6 pt-1.5 text-sm font-semibold text-late">{error}</p>
        <button className="btn-main mt-2 w-full" disabled={busy}>{busy ? "נכנסים…" : "כניסה"}</button>
      </form>
    </main>
  );
}
