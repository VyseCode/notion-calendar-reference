"use client";

import { useEffect, useRef, useState } from "react";
import type { CalendarDTO, EventDTO } from "@/lib/domain/types";
import { api, ApiClientError } from "@/lib/api-client";
import { EmptyState } from "@/components/ui/primitives";
import { SearchIcon } from "@/components/icons";
import { formatTime, monthShort } from "@/lib/domain/events/dates";
import { tint } from "./EventBlock";

interface Props {
  open: boolean;
  calendars: CalendarDTO[];
  onClose: () => void;
  onOpenEvent: (ev: EventDTO) => void;
}

export function SearchPanel({ open, calendars, onClose, onOpenEvent }: Props) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<EventDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      setQ("");
      setResults([]);
      setSearched(false);
      setError(null);
      inputRef.current?.focus();
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const runSearch = async (value: string) => {
    const query = value.trim();
    if (query.length < 2) { setResults([]); setSearched(false); return; }
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<{ events: EventDTO[] }>(`/api/search?q=${encodeURIComponent(query)}&limit=50`);
      setResults(data.events);
      setSearched(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Search failed");
      setResults([]);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => { void runSearch(q); }, 250);
    return () => clearTimeout(t);
  }, [q, open]);

  if (!open) return null;

  const colorOf = (id: string) => calendars.find((c) => c.id === id)?.color ?? "#787774";

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/30 p-4 pt-[10vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} role="dialog" aria-modal="true" aria-label="Search events">
      <div className="dp-anim-pop w-full max-w-[560px] overflow-hidden rounded-xl border border-border-subtle bg-bg-panel shadow-[var(--shadow-modal)]">
        <div className="flex items-center gap-2 border-b border-border-subtle px-3">
          <SearchIcon size={17} className="shrink-0 text-text-muted" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search events by title, description, or location…"
            aria-label="Search events"
            className="h-11 w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <kbd className="rounded border border-border-strong bg-bg-hover px-1.5 py-0.5 text-[11px] text-text-muted">esc</kbd>
        </div>
        <div className="dp-scroll max-h-[50vh] overflow-y-auto p-2">
          {loading ? (
            <div className="flex flex-col gap-2 p-2" aria-label="Searching">
              <div className="dp-skeleton h-12" /><div className="dp-skeleton h-12" />
            </div>
          ) : error ? (
            <p className="px-3 py-6 text-center text-[13px] text-danger" role="alert">{error}</p>
          ) : !searched ? (
            <EmptyState icon={<SearchIcon size={28} />} title="Search your calendar" hint="Try a title word like “review”, “design”, or a location. Minimum 2 characters." />
          ) : results.length === 0 ? (
            <EmptyState icon={<SearchIcon size={28} />} title={`No results for “${q.trim()}”`} hint="Check the spelling, or try a shorter search." />
          ) : (
            <ul className="flex flex-col">
              {results.map((ev) => {
                const s = new Date(ev.start);
                const color = colorOf(ev.calendarId);
                return (
                  <li key={ev.id}>
                    <button type="button" onClick={() => { onOpenEvent(ev); onClose(); }} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-bg-hover">
                      <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-text-primary">{ev.title}</span>
                        <span className="block truncate text-xs text-text-muted">
                          {monthShort(s)} {s.getDate()} · {ev.allDay ? "All day" : formatTime(s)}{ev.location ? ` · ${ev.location}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium" style={{ background: tint(color, 0.16), color }}>{calendars.find((c) => c.id === ev.calendarId)?.name ?? "Calendar"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
