"use client";

import { useMemo, useState } from "react";
import type { OccurrenceDTO } from "@/lib/domain/types";
import { addDays, dayKey, sameDay, startOfDay, weekdayShort } from "@/lib/domain/events/dates";
import { EventBlock } from "./EventBlock";

interface Props {
  gridStart: Date;
  cursor: Date;
  occurrences: OccurrenceDTO[];
  colorOf: (calendarId: string) => string;
  timeFormat: "24h" | "12h";
  onOpen: (occ: OccurrenceDTO) => void;
  onSelectDay: (d: Date) => void;
  onCreateAt: (start: Date, end: Date) => void;
}

export function MonthGrid({ gridStart, cursor, occurrences, colorOf, timeFormat, onOpen, onSelectDay, onCreateAt }: Props) {
  const today = startOfDay(new Date());
  const [expanded, setExpanded] = useState<string | null>(null);
  const days = useMemo(() => Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)), [gridStart]);
  const headerDays = days.slice(0, 7);

  const byDay = useMemo(() => {
    const map = new Map<string, OccurrenceDTO[]>();
    for (const d of days) {
      const dayStart = startOfDay(d).getTime();
      const dayEnd = dayStart + 24 * 3600 * 1000;
      map.set(dayKey(d), occurrences.filter((o) => new Date(o.occurrenceStart).getTime() < dayEnd && new Date(o.occurrenceEnd).getTime() > dayStart));
    }
    return map;
  }, [days, occurrences]);

  return (
    <div className="flex h-full min-w-[560px] flex-col">
      <div className="grid grid-cols-7 border-b border-border-subtle">
        {headerDays.map((d) => (
          <div key={dayKey(d)} className="py-1.5 text-center text-[11px] font-medium uppercase tracking-wide text-text-muted">{weekdayShort(d)}</div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7 grid-rows-6">
        {days.map((d, i) => {
          const inMonth = d.getMonth() === cursor.getMonth();
          const isToday = sameDay(d, today);
          const occs = byDay.get(dayKey(d)) ?? [];
          const showAll = expanded === dayKey(d);
          const visible = showAll ? occs : occs.slice(0, 3);
          return (
            <div
              key={dayKey(d)}
              className={`flex min-h-[92px] flex-col gap-1 border-border-subtle p-1.5 ${i % 7 !== 6 ? "border-r" : ""} ${i < 35 ? "border-b" : ""} ${inMonth ? "bg-bg-panel" : "bg-bg-rail/60"}`}
              onDoubleClick={() => { const s = startOfDay(d); s.setHours(9, 0, 0, 0); const e = new Date(s); e.setHours(10, 0, 0, 0); onCreateAt(s, e); }}
            >
              <button type="button" onClick={() => onSelectDay(startOfDay(d))} className="self-start" aria-label={`Select ${d.toDateString()}`}>
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${isToday ? "bg-accent font-semibold text-white" : inMonth ? "text-text-primary" : "text-text-muted"}`}>{d.getDate()}</span>
              </button>
              <div className="flex flex-col gap-1 overflow-hidden">
                {visible.map((occ) => (
                  <EventBlock key={occ.id + occ.occurrenceStart} occ={occ} color={colorOf(occ.calendarId)} timeFormat={timeFormat} onOpen={onOpen} compact />
                ))}
                {!showAll && occs.length > 3 ? (
                  <button type="button" className="self-start px-1 text-[11px] font-medium text-text-secondary hover:text-text-primary" onClick={() => setExpanded(dayKey(d))}>
                    +{occs.length - 3} more
                  </button>
                ) : null}
                {showAll && occs.length > 3 ? (
                  <button type="button" className="self-start px-1 text-[11px] font-medium text-text-secondary hover:text-text-primary" onClick={() => setExpanded(null)}>
                    Show less
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
