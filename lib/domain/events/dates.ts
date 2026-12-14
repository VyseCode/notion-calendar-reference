export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Monday-start week containing `d` (or Sunday-start when weekStartsOn=0). */
export function weekStartOf(d: Date, weekStartsOn: 0 | 1 = 1): Date {
  const base = startOfDay(d);
  const dow = weekStartsOn === 1 ? (base.getDay() + 6) % 7 : base.getDay();
  return addDays(base, -dow);
}

export function monthGridStart(d: Date, weekStartsOn: 0 | 1 = 1): Date {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  return weekStartOf(first, weekStartsOn);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const monthName = (d: Date) => MONTHS[d.getMonth()];
export const monthShort = (d: Date) => MONTHS_SHORT[d.getMonth()];
export const weekdayShort = (d: Date) => DAYS_SHORT[d.getDay()];
export const weekdayFull = (d: Date) => DAYS_FULL[d.getDay()];

export function formatTime(d: Date, fmt: "24h" | "12h" = "24h"): string {
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  if (fmt === "24h") return `${String(h).padStart(2, "0")}:${m}`;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${suffix}`;
}

export function formatRangeTitle(days: Date[]): string {
  if (!days.length) return "";
  const first = days[0];
  const last = days[days.length - 1];
  if (days.length === 1) return `${weekdayFull(first)}, ${monthShort(first)} ${first.getDate()}, ${first.getFullYear()}`;
  if (first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear()) {
    return `${monthShort(first)} ${first.getDate()} – ${last.getDate()}, ${first.getFullYear()}`;
  }
  if (first.getFullYear() === last.getFullYear()) {
    return `${monthShort(first)} ${first.getDate()} – ${monthShort(last)} ${last.getDate()}, ${first.getFullYear()}`;
  }
  return `${monthShort(first)} ${first.getDate()}, ${first.getFullYear()} – ${monthShort(last)} ${last.getDate()}, ${last.getFullYear()}`;
}

export function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function toLocalDateValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseLocalInput(v: string): Date {
  return new Date(v);
}
