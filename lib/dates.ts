const TZ = "Asia/Jerusalem";

export const WEEKDAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
export const MONTHS = [
  "ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני",
  "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר",
];

const isoFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** Current calendar date in Israel, as YYYY-MM-DD. */
export const today = (now = new Date()) => isoFormat.format(now);

const parse = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);

/** True only for real calendar dates (rejects 2026-02-30). */
export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = parse(v);
  return !Number.isNaN(d.getTime()) && toIso(d) === v;
}

export function addDays(iso: string, n: number) {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}

export const weekday = (iso: string) => parse(iso).getUTCDay();
/** Sunday of the week that contains the date. */
export const weekStart = (iso: string) => addDays(iso, -weekday(iso));
export const dayDiff = (a: string, b: string) => Math.round((parse(a).getTime() - parse(b).getTime()) / 86_400_000);

export function dueLabel(due: string, now: string) {
  const diff = dayDiff(due, now);
  if (diff === 0) return "היום";
  if (diff === 1) return "מחר";
  if (diff === -1) return "אתמול";
  if (diff < 0 && diff >= -14) return `לפני ${-diff} ימים`;
  if (diff > 1 && diff < 7) return `יום ${WEEKDAYS[weekday(due)]}`;
  return longDate(due, now);
}

export function longDate(iso: string, now?: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const year = now && now.startsWith(String(y)) ? "" : ` ${y}`;
  return `${d} ב${MONTHS[m - 1]}${year}`;
}

/** Six-week grid would jump in height, so return only the weeks the month touches. */
export function monthGrid(year: number, month: number): string[] {
  const first = toIso(new Date(Date.UTC(year, month, 1)));
  const last = toIso(new Date(Date.UTC(year, month + 1, 0)));
  const days: string[] = [];
  for (let d = weekStart(first); d <= last || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  return days;
}
