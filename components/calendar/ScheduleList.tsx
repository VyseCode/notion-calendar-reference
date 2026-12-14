"use client";

import { useMemo } from "react";
import type { OccurrenceDTO } from "@/lib/domain/types";
import { dayKey, formatTime, monthShort, sameDay, startOfDay, weekdayFull } from "@/lib/domain/events/dates";
import { tint } from "./EventBlock";
import { CalendarIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/primitives";

interface Props {
  days: Date[];
  occurrences: OccurrenceDTO[];
  colorOf: (calendarId: string) => string;
  timeFormat: "24h" | "12h";
  onOpen: (occ: OccurrenceDTO) => void;
}

export function ScheduleList({ days, occurrences, colorOf, timeFormat, onOpen }: Props) {
  const today = startOfDay(new Date());
  const grouped = useMemo(() => {
    const map = new Map<string, { day: Date; items: OccurrenceDTO[] }>();
    for (const d of days) {
      const dayStart = startOfDay(d).getTime();
      const dayEnd = dayStart + 24 * 3600 * 1000;
      const items = occurrences
        .filter((o) => new Date(o.occurrenceStart).getTime() < dayEnd && new Date(o.occurrenceEnd).getTime() > dayStart)
        .sort((a, b) => a.occurrenceStart.localeCompare(b.occurrenceStart));
      if (items.length) map.set(dayKey(d), { day: d, items });
    }
    return [...map.values()];
  }, [days, occurrences]);

  if (!grouped.length) {
    return <EmptyState icon={<CalendarIcon size={36} />} title="Nothing scheduled" hint="This range has no events. Use the Create button or drag on the week grid to add one." />;
  }

  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-4">
      {grouped.map(({ day, items }) => (
        <section key={dayKey(day)} className="mb-6" aria-label={day.toDateString()}>
          <h3 className="mb-2 flex items-baseline gap-2 text-[13px] font-semibold text-text-primary">
            {weekdayFull(day)}
            <span className="text-xs font-normal text-text-muted">{monthShort(day)} {day.getDate()}{sameDay(day, today) ? " · Today" : ""}</span>
          </h3>
          <div className="overflow-hidden rounded-lg border border-border-subtle">
            {items.map((occ, idx) => {
              const s = new Date(occ.occurrenceStart);
              const color = colorOf(occ.calendarId);
              return (
                <button key={occ.id + occ.occurrenceStart} type="button" onClick={() => onOpen(occ)} className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-bg-hover ${idx > 0 ? "border-t border-border-subtle" : ""}`}>
                  <span className="w-20 shrink-0 text-xs text-text-secondary">{occ.allDay ? "All day" : formatTime(s, timeFormat)}</span>
                  <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-text-primary">{occ.title}</span>
                    {occ.location ? <span className="block truncate text-xs text-text-muted">{occ.location}</span> : null}
                  </span>
                  <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium" style={{ background: tint(color, 0.16), color }}>{occ.showAs}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
