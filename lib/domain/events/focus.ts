import type { OccurrenceDTO } from "../types";

export interface FocusSuggestion {
  title: string;
  sourceEventId: string;
  sourceTitle: string;
  start: string;
  end: string;
  minutes: number;
  reason: string;
}

const TASK_HINTS = ["write", "review", "plan", "focus", "deep", "draft", "prepare", "design", "code", "study", "read", "think", "strategy", "outline"];

export function isTaskLike(title: string): boolean {
  const t = title.toLowerCase();
  return TASK_HINTS.some((h) => t.includes(h));
}

interface BusyInterval { start: number; end: number }

/** Find free gaps within working hours (08:00–20:00 local) not covered by busy events. */
export function findFreeGaps(occurrences: OccurrenceDTO[], from: Date, to: Date, minMinutes = 60): BusyInterval[] {
  const busy: BusyInterval[] = occurrences
    .filter((o) => o.showAs === "busy" && !o.allDay)
    .map((o) => ({ start: new Date(o.occurrenceStart).getTime(), end: new Date(o.occurrenceEnd).getTime() }))
    .sort((a, b) => a.start - b.start);

  const gaps: BusyInterval[] = [];
  const cursor = new Date(from);
  // iterate day by day over working window
  while (cursor.getTime() < to.getTime()) {
    const dayStart = new Date(cursor); dayStart.setHours(8, 0, 0, 0);
    const dayEnd = new Date(cursor); dayEnd.setHours(20, 0, 0, 0);
    const winStart = Math.max(dayStart.getTime(), from.getTime());
    const winEnd = Math.min(dayEnd.getTime(), to.getTime());
    if (winEnd > winStart) {
      let cur = winStart;
      for (const b of busy) {
        if (b.end <= winStart || b.start >= winEnd) continue;
        if (b.start > cur && b.start - cur >= minMinutes * 60000) gaps.push({ start: cur, end: Math.min(b.start, winEnd) });
        cur = Math.max(cur, Math.min(b.end, winEnd));
      }
      if (winEnd - cur >= minMinutes * 60000) gaps.push({ start: cur, end: winEnd });
    }
    cursor.setDate(cursor.getDate() + 1);
    cursor.setHours(0, 0, 0, 0);
  }
  return gaps;
}

export function suggestFocusBlocks(occurrences: OccurrenceDTO[], from: Date, to: Date, maxSuggestions = 6): FocusSuggestion[] {
  const gaps = findFreeGaps(occurrences, from, to, 60);
  const taskEvents = occurrences.filter((o) => isTaskLike(o.title) && !o.allDay);
  const suggestions: FocusSuggestion[] = [];
  const usedGaps = new Set<number>();

  // Prefer pairing task-like events with the earliest suitable gap.
  for (const ev of taskEvents) {
    if (suggestions.length >= maxSuggestions) break;
    const gi = gaps.findIndex((g, i) => !usedGaps.has(i) && g.end - g.start >= 60 * 60000);
    if (gi === -1) break;
    usedGaps.add(gi);
    const gap = gaps[gi];
    const minutes = Math.min(120, Math.floor((gap.end - gap.start) / 60000));
    const start = new Date(gap.start);
    const end = new Date(gap.start + minutes * 60000);
    suggestions.push({
      title: /^focus:/i.test(ev.title) ? ev.title : `Focus: ${ev.title}`,
      sourceEventId: ev.id,
      sourceTitle: ev.title,
      start: start.toISOString(),
      end: end.toISOString(),
      minutes,
      reason: `Free ${minutes}m slot near “${ev.title}” — block it before meetings fill the day.`,
    });
  }

  // Fill remaining slots with generic deep-work blocks.
  for (let i = 0; i < gaps.length && suggestions.length < maxSuggestions; i++) {
    if (usedGaps.has(i)) continue;
    const gap = gaps[i];
    const minutes = Math.min(90, Math.floor((gap.end - gap.start) / 60000));
    if (minutes < 60) continue;
    usedGaps.add(i);
    suggestions.push({
      title: "Focus block",
      sourceEventId: "",
      sourceTitle: "",
      start: new Date(gap.start).toISOString(),
      end: new Date(gap.start + minutes * 60000).toISOString(),
      minutes,
      reason: `Open ${minutes}m in your working hours — protect it for deep work.`,
    });
  }
  return suggestions;
}
