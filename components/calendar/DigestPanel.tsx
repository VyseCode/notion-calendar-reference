"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiClientError } from "@/lib/api-client";
import { Button, EmptyState } from "@/components/ui/primitives";
import { ChartIcon, CopyIcon } from "@/components/icons";
import { monthShort } from "@/lib/domain/events/dates";

interface DigestDTO {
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

interface Props {
  weekAnchor: Date;
  calendarNameOf: (id: string) => string;
  onError: (msg: string) => void;
  onToast: (msg: string) => void;
}

function fmtHours(mins: number): string {
  if (mins < 60) return `${mins}m`;
  return `${(mins / 60).toFixed(1)}h`;
}

export function DigestPanel({ weekAnchor, calendarNameOf, onError, onToast }: Props) {
  const [digest, setDigest] = useState<DigestDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<{ digest: DigestDTO }>(`/api/digest?week=${encodeURIComponent(weekAnchor.toISOString())}`);
      setDigest(data.digest);
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : "Could not load weekly digest");
    } finally {
      setLoading(false);
    }
  }, [weekAnchor, onError]);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => { if (!cancelled) void load(); }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [load]);

  const copySummary = async () => {
    if (!digest) return;
    try {
      await navigator.clipboard.writeText(digest.summary);
      onToast("Digest copied to clipboard");
    } catch {
      onError("Clipboard unavailable in this browser");
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-2 p-4" aria-label="Loading weekly digest">
        <div className="dp-skeleton h-20" /><div className="dp-skeleton h-24" /><div className="dp-skeleton h-16" />
      </div>
    );
  }

  if (!digest || digest.totalEvents === 0) {
    return <EmptyState icon={<ChartIcon size={32} />} title="A quiet week" hint="No events in this week yet. The digest fills in as your calendar does." action={<Button size="sm" onClick={() => void load()}>Refresh</Button>} />;
  }

  const maxCal = Math.max(1, ...digest.byCalendar.map((c) => c.count));
  const busiest = digest.busiestDay ? new Date(`${digest.busiestDay.date}T12:00:00`) : null;

  return (
    <div className="dp-scroll h-full overflow-y-auto p-3">
      <div className="rounded-lg border border-border-subtle bg-bg-rail/60 p-3">
        <p className="text-[13px] leading-relaxed text-text-primary">{digest.summary}</p>
        <div className="mt-2 flex justify-end">
          <Button size="sm" variant="secondary" onClick={() => void copySummary()}><CopyIcon size={13} /> Copy summary</Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-border-subtle p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-text-muted">Meetings</p>
          <p className="mt-0.5 text-lg font-semibold text-text-primary">{fmtHours(digest.meetingMinutes)}</p>
        </div>
        <div className="rounded-lg border border-border-subtle p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-text-muted">Focus time</p>
          <p className="mt-0.5 text-lg font-semibold text-text-primary">{fmtHours(digest.focusMinutes)}</p>
        </div>
        <div className="rounded-lg border border-border-subtle p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-text-muted">Events</p>
          <p className="mt-0.5 text-lg font-semibold text-text-primary">{digest.totalEvents}</p>
          <p className="text-xs text-text-muted">{digest.allDayCount} all-day</p>
        </div>
        <div className="rounded-lg border border-border-subtle p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-text-muted">Busiest day</p>
          <p className="mt-0.5 text-lg font-semibold text-text-primary">{busiest ? `${monthShort(busiest)} ${busiest.getDate()}` : "—"}</p>
          <p className="text-xs text-text-muted">{digest.busiestDay ? `${digest.busiestDay.count} events` : ""}</p>
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-border-subtle p-3">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-text-muted">By calendar</p>
        <div className="flex flex-col gap-1.5">
          {digest.byCalendar.map((c) => (
            <div key={c.calendarId} className="flex items-center gap-2 text-xs">
              <span className="w-28 truncate text-text-secondary">{calendarNameOf(c.calendarId)}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-bg-active"><span className="block h-full rounded-full bg-accent" style={{ width: `${(c.count / maxCal) * 100}%` }} /></span>
              <span className="w-6 text-right font-medium text-text-primary">{c.count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-border-subtle p-3">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-text-muted">RSVPs</p>
        <div className="flex flex-wrap gap-1.5 text-xs text-text-secondary">
          <span>{digest.rsvpCounts.accepted} accepted</span><span aria-hidden>·</span>
          <span>{digest.rsvpCounts.maybe} maybe</span><span aria-hidden>·</span>
          <span>{digest.rsvpCounts.declined} declined</span><span aria-hidden>·</span>
          <span>{digest.rsvpCounts.pending} pending</span>
        </div>
      </div>
    </div>
  );
}
