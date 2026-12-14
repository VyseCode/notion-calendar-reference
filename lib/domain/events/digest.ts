import type { OccurrenceDTO } from "../types";

export interface DigestDTO {
  weekStart: string;
  weekEnd: string;
  totalEvents: number;
  meetingMinutes: number;
  focusMinutes: number;
  allDayCount: number;
  busiestDay: { date: string; count: number } | null;
  rsvpCounts: { accepted: number; declined: number; maybe: number; pending: number };
  byCalendar: { calendarId: string; count: number }[];
  summary: string;
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function buildDigest(occurrences: OccurrenceDTO[], weekStart: Date, weekEnd: Date): DigestDTO {
  let meetingMinutes = 0;
  let focusMinutes = 0;
  let allDayCount = 0;
  const perDay = new Map<string, number>();
  const perCal = new Map<string, number>();
  const rsvpCounts = { accepted: 0, declined: 0, maybe: 0, pending: 0 };

  for (const o of occurrences) {
    const key = dayKey(o.occurrenceStart);
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
    perCal.set(o.calendarId, (perCal.get(o.calendarId) ?? 0) + 1);
    if (o.allDay) allDayCount += 1;
    else {
      const mins = Math.max(0, Math.round((new Date(o.occurrenceEnd).getTime() - new Date(o.occurrenceStart).getTime()) / 60000));
      if (/focus/i.test(o.title)) focusMinutes += mins;
      else if (o.showAs === "busy") meetingMinutes += mins;
    }
    for (const g of o.guests) rsvpCounts[g.rsvp] = (rsvpCounts[g.rsvp] ?? 0) + 1;
  }

  let busiestDay: DigestDTO["busiestDay"] = null;
  for (const [date, count] of perDay) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { date, count };
  }

  const fmtH = (m: number) => `${(m / 60).toFixed(1)}h`;
  const summary = occurrences.length === 0
    ? "No events this week — a completely open week."
    : `This week: ${occurrences.length} events, ${fmtH(meetingMinutes)} in meetings, ${fmtH(focusMinutes)} of focus time${busiestDay ? `, busiest day ${busiestDay.date} (${busiestDay.count} events)` : ""}. RSVPs: ${rsvpCounts.accepted} accepted, ${rsvpCounts.maybe} maybe, ${rsvpCounts.declined} declined.`;

  return {
    weekStart: weekStart.toISOString(),
    weekEnd: weekEnd.toISOString(),
    totalEvents: occurrences.length,
    meetingMinutes,
    focusMinutes,
    allDayCount,
    busiestDay,
    rsvpCounts,
    byCalendar: [...perCal.entries()].map(([calendarId, count]) => ({ calendarId, count })).sort((a, b) => b.count - a.count),
    summary,
  };
}
