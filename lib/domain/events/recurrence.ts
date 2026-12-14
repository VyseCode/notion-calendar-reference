export interface RecurrenceRule {
  freq: "daily" | "weekly" | "monthly";
  interval: number;
  until: Date | null;
  count: number | null;
}

export interface OccurrenceWindow {
  start: Date;
  end: Date;
}

const MAX_OCCURRENCES = 366;

function addFreq(date: Date, freq: RecurrenceRule["freq"], interval: number): Date {
  const d = new Date(date);
  if (freq === "daily") d.setDate(d.getDate() + interval);
  else if (freq === "weekly") d.setDate(d.getDate() + 7 * interval);
  else {
    const day = d.getDate();
    d.setMonth(d.getMonth() + interval);
    // clamp day overflow (e.g. Jan 31 -> Feb 28)
    if (d.getDate() !== day) d.setDate(0);
  }
  return d;
}

/**
 * Expand a (possibly recurring) event into occurrences overlapping [from, to).
 * Bounded: at most MAX_OCCURRENCES instances, and iteration stops once the
 * occurrence start passes `to` (plus one duration lookback for overlap).
 */
export function expandOccurrences(
  start: Date,
  end: Date,
  recurrence: RecurrenceRule | null,
  from: Date,
  to: Date,
): OccurrenceWindow[] {
  const duration = end.getTime() - start.getTime();
  const out: OccurrenceWindow[] = [];
  if (!recurrence) {
    if (start.getTime() < to.getTime() && end.getTime() > from.getTime()) {
      out.push({ start: new Date(start), end: new Date(end) });
    }
    return out;
  }
  let cursor = new Date(start);
  let produced = 0;
  while (produced < MAX_OCCURRENCES) {
    if (recurrence.count !== null && produced >= recurrence.count) break;
    if (recurrence.until && cursor.getTime() > recurrence.until.getTime()) break;
    if (cursor.getTime() >= to.getTime()) break;
    const occEnd = new Date(cursor.getTime() + duration);
    if (occEnd.getTime() > from.getTime() && cursor.getTime() < to.getTime()) {
      out.push({ start: new Date(cursor), end: occEnd });
    }
    produced += 1;
    cursor = addFreq(cursor, recurrence.freq, recurrence.interval);
  }
  return out;
}
