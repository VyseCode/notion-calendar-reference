"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiClientError } from "@/lib/api-client";
import { Button, EmptyState } from "@/components/ui/primitives";
import { FocusIcon, SparkleIcon } from "@/components/icons";
import { formatTime } from "@/lib/domain/events/dates";

export interface FocusSuggestionDTO {
  title: string;
  sourceEventId: string;
  sourceTitle: string;
  start: string;
  end: string;
  minutes: number;
  reason: string;
}

interface Props {
  from: Date;
  to: Date;
  defaultCalendarId: string;
  onCreated: () => void;
  onError: (msg: string) => void;
  onToast: (msg: string) => void;
}

export function FocusPanel({ from, to, defaultCalendarId, onCreated, onError, onToast }: Props) {
  const [suggestions, setSuggestions] = useState<FocusSuggestionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<{ suggestions: FocusSuggestionDTO[] }>(`/api/focus?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`);
      setSuggestions(data.suggestions);
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : "Could not load focus suggestions");
    } finally {
      setLoading(false);
    }
  }, [from, to, onError]);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => { if (!cancelled) void load(); }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [load]);

  const createBlock = async (s: FocusSuggestionDTO) => {
    if (!defaultCalendarId) { onError("Create a calendar first"); return; }
    const key = s.start + s.title;
    setCreatingId(key);
    try {
      await api.post("/api/events", {
        calendarId: defaultCalendarId,
        title: s.title,
        description: s.sourceTitle ? `Focus block suggested from “${s.sourceTitle}”. ${s.reason}` : s.reason,
        location: "",
        start: s.start,
        end: s.end,
        allDay: false,
        recurrence: null,
        reminders: [900],
        guests: [],
        showAs: "busy",
      });
      onToast("Focus block created");
      setDismissed((prev) => new Set(prev).add(key));
      onCreated();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : "Could not create focus block");
    } finally {
      setCreatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-2 p-4" aria-label="Loading focus suggestions">
        <div className="dp-skeleton h-16" /><div className="dp-skeleton h-16" /><div className="dp-skeleton h-16" />
      </div>
    );
  }

  const visible = suggestions.filter((s) => !dismissed.has(s.start + s.title));

  return (
    <div className="dp-scroll h-full overflow-y-auto p-3">
      <div className="mb-3 flex items-start gap-2 px-1">
        <SparkleIcon size={16} className="mt-0.5 shrink-0 text-accent" />
        <p className="text-xs leading-relaxed text-text-secondary">
          Daypage scans your working hours (08:00–20:00) for free gaps and pairs them with task-like events. Accepting a suggestion creates a real focus event.
        </p>
      </div>
      {visible.length === 0 ? (
        <EmptyState icon={<FocusIcon size={32} />} title="No focus gaps found" hint="Your working hours are fully booked in this range — or there are no task-like events to protect time for." action={<Button size="sm" onClick={() => void load()}>Refresh suggestions</Button>} />
      ) : (
        <div className="flex flex-col gap-2">
          {visible.map((s) => {
            const key = s.start + s.title;
            return (
              <article key={key} className="rounded-lg border border-border-subtle bg-bg-panel p-3">
                <p className="text-[13px] font-medium text-text-primary">{s.title}</p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {new Date(s.start).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {formatTime(new Date(s.start))} – {formatTime(new Date(s.end))} ({s.minutes}m)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">{s.reason}</p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="primary" loading={creatingId === key} onClick={() => void createBlock(s)}>Add focus block</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDismissed((prev) => new Set(prev).add(key))}>Dismiss</Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
