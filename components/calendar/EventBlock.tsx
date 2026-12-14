"use client";

import type { OccurrenceDTO } from "@/lib/domain/types";
import { formatTime } from "@/lib/domain/events/dates";
import { RepeatIcon } from "@/components/icons";

export function tint(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

interface Props {
  occ: OccurrenceDTO;
  color: string;
  timeFormat: "24h" | "12h";
  onOpen: (occ: OccurrenceDTO) => void;
  compact?: boolean;
}

export function EventBlock({ occ, color, timeFormat, onOpen, compact }: Props) {
  const start = new Date(occ.occurrenceStart);
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onOpen(occ); }}
      className="group flex w-full items-start gap-1 overflow-hidden rounded-md px-1.5 py-0.5 text-left transition-shadow hover:shadow-sm"
      style={{ background: tint(color, 0.16), borderLeft: `3px solid ${color}` }}
      title={`${occ.title} · ${formatTime(start, timeFormat)}`}
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1">
          <span className="truncate text-xs font-medium leading-tight text-text-primary">{occ.title}</span>
          {occ.isRecurringInstance ? <RepeatIcon size={11} className="shrink-0 text-text-muted" /> : null}
        </span>
        {!compact ? (
          <span className="block truncate text-[11px] leading-tight text-text-secondary">
            {occ.allDay ? "All day" : formatTime(start, timeFormat)}
            {occ.location ? ` · ${occ.location}` : ""}
          </span>
        ) : null}
      </span>
    </button>
  );
}
