"use client";

import { useMemo, useRef, useState } from "react";
import type { OccurrenceDTO } from "@/lib/domain/types";
import { dayKey, formatTime, sameDay, startOfDay, weekdayShort } from "@/lib/domain/events/dates";
import { EventBlock } from "./EventBlock";

const HOUR_H = 48;
const HOURS = Array.from({ length: 24 }, (_, i) => i);

interface Props {
  days: Date[];
  occurrences: OccurrenceDTO[];
  colorOf: (calendarId: string) => string;
  timeFormat: "24h" | "12h";
  onOpen: (occ: OccurrenceDTO) => void;
  onCreateAt: (start: Date, end: Date) => void;
  onSelectDay: (d: Date) => void;
}

function overlapsDay(occ: OccurrenceDTO, day: Date): boolean {
  const s = new Date(occ.occurrenceStart);
  const e = new Date(occ.occurrenceEnd);
  const dayStart = startOfDay(day).getTime();
  const dayEnd = dayStart + 24 * 3600 * 1000;
  return s.getTime() < dayEnd && e.getTime() > dayStart;
}

export function WeekGrid({ days, occurrences, colorOf, timeFormat, onOpen, onCreateAt, onSelectDay }: Props) {
  const today = startOfDay(new Date());
  const [drag, setDrag] = useState<{ dayIdx: number; startHour: number; endHour: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const allDayByDay = useMemo(() => {
    const map = new Map<string, OccurrenceDTO[]>();
    for (const d of days) {
      map.set(dayKey(d), occurrences.filter((o) => o.allDay && overlapsDay(o, d)));
    }
    return map;
  }, [days, occurrences]);

  const timedByDay = useMemo(() => {
    const map = new Map<string, OccurrenceDTO[]>();
    for (const d of days) {
      map.set(dayKey(d), occurrences.filter((o) => !o.allDay && overlapsDay(o, d)));
    }
    return map;
  }, [days, occurrences]);

  const hourFromEvent = (e: React.MouseEvent, dayIdx: number) => {
    const el = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const y = e.clientY - el.top;
    const hour = Math.floor(y / HOUR_H);
    return { dayIdx, hour: Math.min(23, Math.max(0, hour)) };
  };

  const handleMouseDown = (e: React.MouseEvent, dayIdx: number) => {
    if ((e.target as HTMLElement).closest("button[data-event]")) return;
    const { hour } = hourFromEvent(e, dayIdx);
    setDrag({ dayIdx, startHour: hour, endHour: hour });
  };

  const handleMouseMove = (e: React.MouseEvent, dayIdx: number) => {
    if (!drag || drag.dayIdx !== dayIdx) return;
    const { hour } = hourFromEvent(e, dayIdx);
    setDrag((prev) => (prev ? { ...prev, endHour: hour } : prev));
  };

  const handleMouseUp = (e: React.MouseEvent, dayIdx: number) => {
    if (!drag || drag.dayIdx !== dayIdx) return;
    const { hour } = hourFromEvent(e, dayIdx);
    const lo = Math.min(drag.startHour, hour);
    const hi = Math.max(drag.startHour, hour);
    const day = days[dayIdx];
    const start = new Date(day); start.setHours(lo, 0, 0, 0);
    const end = new Date(day); end.setHours(hi + 1, 0, 0, 0);
    setDrag(null);
    onCreateAt(start, end);
  };

  const now = new Date();
  const nowTop = (now.getHours() + now.getMinutes() / 60) * HOUR_H;

  return (
    <div className="flex min-w-[560px] flex-col" ref={gridRef}>
      {/* Day headers */}
      <div className="sticky top-0 z-10 flex border-b border-border-subtle bg-bg-panel">
        <div className="w-14 shrink-0" />
        {days.map((d) => {
          const isToday = sameDay(d, today);
          return (
            <button key={dayKey(d)} type="button" onClick={() => onSelectDay(startOfDay(d))} className="flex flex-1 flex-col items-center gap-0.5 py-2 transition-colors hover:bg-bg-hover" aria-label={`Select ${d.toDateString()}`}>
              <span className="text-[11px] font-medium uppercase tracking-wide text-text-muted">{weekdayShort(d)}</span>
              <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[15px] ${isToday ? "bg-accent font-semibold text-white" : "text-text-primary"}`}>{d.getDate()}</span>
            </button>
          );
        })}
      </div>

      {/* All-day row */}
      <div className="flex border-b border-border-subtle bg-bg-panel">
        <div className="flex w-14 shrink-0 items-start justify-end pr-2 pt-1 text-[10px] text-text-muted">all-day</div>
        {days.map((d) => (
          <div key={dayKey(d)} className="flex min-h-[28px] flex-1 flex-col gap-1 border-l border-border-subtle px-1 py-1">
            {(allDayByDay.get(dayKey(d)) ?? []).map((occ) => (
              <span key={occ.id + occ.occurrenceStart} data-event>
                <EventBlock occ={occ} color={colorOf(occ.calendarId)} timeFormat={timeFormat} onOpen={onOpen} compact />
              </span>
            ))}
          </div>
        ))}
      </div>

      {/* Time grid */}
      <div className="relative flex select-none">
        <div className="w-14 shrink-0">
          {HOURS.map((h) => (
            <div key={h} style={{ height: HOUR_H }} className="relative">
              {h > 0 ? <span className="absolute -top-2 right-2 text-[10px] text-text-muted">{formatTime(new Date(2000, 0, 1, h), timeFormat).replace(":00", "")}</span> : null}
            </div>
          ))}
        </div>
        {days.map((d, dayIdx) => {
          const isToday = sameDay(d, today);
          const dayOccs = timedByDay.get(dayKey(d)) ?? [];
          return (
            <div
              key={dayKey(d)}
              className="relative flex-1 border-l border-border-subtle"
              onMouseDown={(e) => handleMouseDown(e, dayIdx)}
              onMouseMove={(e) => handleMouseMove(e, dayIdx)}
              onMouseUp={(e) => handleMouseUp(e, dayIdx)}
              role="gridcell"
              aria-label={`${d.toDateString()} — drag to create an event`}
            >
              {HOURS.map((h) => (
                <div key={h} style={{ height: HOUR_H }} className={`border-b border-border-subtle/70 ${h % 2 === 0 ? "" : "bg-bg-rail/40"}`} />
              ))}
              {drag && drag.dayIdx === dayIdx ? (
                <div
                  className="pointer-events-none absolute left-1 right-1 z-10 rounded-md border border-accent bg-accent/15"
                  style={{ top: Math.min(drag.startHour, drag.endHour) * HOUR_H + 2, height: Math.abs(drag.endHour - drag.startHour + 1) * HOUR_H - 4 }}
                />
              ) : null}
              {isToday ? (
                <div className="pointer-events-none absolute left-0 right-0 z-10 flex items-center" style={{ top: nowTop }} aria-hidden>
                  <span className="h-2 w-2 -translate-x-1 rounded-full bg-danger" />
                  <span className="h-px flex-1 bg-danger" />
                </div>
              ) : null}
              {dayOccs.map((occ) => {
                const s = new Date(occ.occurrenceStart);
                const e = new Date(occ.occurrenceEnd);
                const dayStart = startOfDay(d);
                const topMin = Math.max(0, (s.getTime() - dayStart.getTime()) / 60000);
                const heightMin = Math.min(24 * 60 - topMin, Math.max(15, (e.getTime() - s.getTime()) / 60000));
                return (
                  <div key={occ.id + occ.occurrenceStart} data-event className="absolute left-1 right-1 z-[5]" style={{ top: (topMin / 60) * HOUR_H + 1, height: (heightMin / 60) * HOUR_H - 2 }}>
                    <EventBlock occ={occ} color={colorOf(occ.calendarId)} timeFormat={timeFormat} onOpen={onOpen} compact={heightMin < 45} />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
