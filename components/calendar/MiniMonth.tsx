"use client";

import { useMemo } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { IconButton } from "@/components/ui/primitives";
import { addDays, dayKey, monthGridStart, monthName, sameDay, startOfDay, weekdayShort } from "@/lib/domain/events/dates";

interface Props {
  cursor: Date;
  selected: Date;
  weekStartsOn: 0 | 1;
  onSelect: (d: Date) => void;
  onNavigate: (d: Date) => void;
}

export function MiniMonth({ cursor, selected, weekStartsOn, onSelect, onNavigate }: Props) {
  const gridStart = monthGridStart(cursor, weekStartsOn);
  const days = useMemo(() => Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)), [gridStart]);
  const today = startOfDay(new Date());
  const headerDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(gridStart, i)), [gridStart]);

  const shiftMonth = (delta: number) => {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1);
    onNavigate(next);
  };

  return (
    <div className="px-3 pt-1">
      <div className="flex items-center justify-between py-1.5">
        <span className="text-[13px] font-semibold text-text-primary">{monthName(cursor)} {cursor.getFullYear()}</span>
        <span className="flex items-center gap-0.5">
          <IconButton label="Previous month" onClick={() => shiftMonth(-1)}><ChevronLeftIcon size={15} /></IconButton>
          <IconButton label="Next month" onClick={() => shiftMonth(1)}><ChevronRightIcon size={15} /></IconButton>
        </span>
      </div>
      <div className="grid grid-cols-7" aria-hidden>
        {headerDays.map((d) => (
          <span key={dayKey(d)} className="flex h-6 items-center justify-center text-[10px] font-medium uppercase tracking-wide text-text-muted">
            {weekdayShort(d)[0]}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 pb-2" role="grid" aria-label="Mini calendar">
        {days.map((d) => {
          const inMonth = d.getMonth() === cursor.getMonth();
          const isToday = sameDay(d, today);
          const isSelected = sameDay(d, selected);
          return (
            <button
              key={dayKey(d)}
              type="button"
              role="gridcell"
              aria-label={`${d.toDateString()}${isToday ? ", today" : ""}`}
              aria-current={isToday ? "date" : undefined}
              onClick={() => onSelect(startOfDay(d))}
              className={`flex h-7 w-7 items-center justify-center justify-self-center rounded-full text-xs transition-colors ${
                isSelected ? "bg-accent font-semibold text-white hover:bg-accent-hover" : isToday ? "font-semibold text-accent hover:bg-bg-hover" : inMonth ? "text-text-primary hover:bg-bg-hover" : "text-text-muted/60 hover:bg-bg-hover"
              }`}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
