import type { Metadata, Viewport } from "next";
import { Assistant } from "next/font/google";
import "./globals.css";

const font = Assistant({ subsets: ["hebrew", "latin"], variable: "--font-app" });

export const metadata: Metadata = {
  title: "המשימות שלי",
  description: "ניהול משימות אישי עם סוכן AI",
  appleWebApp: { title: "המשימות שלי" },
};
export const viewport: Viewport = { themeColor: "#f4f5f2" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
