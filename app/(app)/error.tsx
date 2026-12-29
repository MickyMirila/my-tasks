"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-xl font-bold">לא הצלחנו לטעון את המשימות</h1>
        <p className="mt-1 text-dim">יכול להיות שמסד הנתונים לא זמין כרגע.</p>
        <button className="btn-main mt-5" onClick={reset}>לנסות שוב</button>
      </div>
    </main>
  );
}
