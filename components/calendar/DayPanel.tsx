"use client";

import { useCallback, useEffect, useState } from "react";
import type { CalendarDTO, OccurrenceDTO, PublicUser } from "@/lib/domain/types";
import { api, ApiClientError } from "@/lib/api-client";
import { Badge, Button, EmptyState, Textarea } from "@/components/ui/primitives";
import { CalendarIcon, ClockIcon, NoteIcon, PinIcon, RepeatIcon, UsersIcon } from "@/components/icons";
import { formatTime, monthShort, weekdayFull } from "@/lib/domain/events/dates";
import { tint } from "./EventBlock";

interface Props {
  day: Date;
  occurrences: OccurrenceDTO[];
  calendars: CalendarDTO[];
  currentUser: PublicUser;
  timeFormat: "24h" | "12h";
  onOpen: (occ: OccurrenceDTO) => void;
  onChanged: () => void;
  onError: (msg: string) => void;
  onToast: (msg: string) => void;
}

export function DayPanel({ day, occurrences, calendars, currentUser, timeFormat, onOpen, onChanged, onError, onToast }: Props) {
  const colorOf = (id: string) => calendars.find((c) => c.id === id)?.color ?? "#787774";
  const dayStart = new Date(day); dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart); dayEnd.setDate(dayEnd.getDate() + 1);
  const todays = occurrences
    .filter((o) => new Date(o.occurrenceStart).getTime() < dayEnd.getTime() && new Date(o.occurrenceEnd).getTime() > dayStart.getTime())
    .sort((a, b) => a.occurrenceStart.localeCompare(b.occurrenceStart));

  const [noteEventId, setNoteEventId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);

  const loadNote = useCallback(async (eventId: string) => {
    try {
      const data = await api.get<{ note: { title: string; body: string } }>(`/api/notes/${eventId}`);
      setNoteTitle(data.note.title);
      setNoteBody(data.note.body);
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : "Could not load notes");
    }
  }, [onError]);

  useEffect(() => {
    if (!noteEventId) return;
    let cancelled = false;
    const t = setTimeout(() => { if (!cancelled) void loadNote(noteEventId); }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [noteEventId, loadNote]);

  const saveNote = async () => {
    if (!noteEventId) return;
    setNoteSaving(true);
    try {
      await api.patch(`/api/notes/${noteEventId}`, { title: noteTitle, body: noteBody });
      onToast("Notes saved");
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : "Could not save notes");
    } finally {
      setNoteSaving(false);
    }
  };

  const rsvp = async (occ: OccurrenceDTO, status: "accepted" | "declined" | "maybe") => {
    try {
      await api.post(`/api/events/${occ.id}/rsvp`, { status });
      onToast(status === "accepted" ? "You accepted this event" : status === "declined" ? "You declined this event" : "Marked as maybe");
      onChanged();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : "Could not update RSVP");
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border-subtle px-4 py-3">
        <h2 className="text-[15px] font-semibold text-text-primary">{weekdayFull(day)}</h2>
        <p className="text-xs text-text-muted">{monthShort(day)} {day.getDate()}, {day.getFullYear()} · {todays.length} event{todays.length === 1 ? "" : "s"}</p>
      </div>

      <div className="dp-scroll flex-1 overflow-y-auto px-3 py-3">
        {todays.length === 0 ? (
          <EmptyState icon={<CalendarIcon size={32} />} title="No events this day" hint="Pick another day, or create an event from the grid." />
        ) : (
          <div className="flex flex-col gap-2">
            {todays.map((occ) => {
              const color = colorOf(occ.calendarId);
              const s = new Date(occ.occurrenceStart);
              const e = new Date(occ.occurrenceEnd);
              const myGuest = occ.guests.find((g) => g.email === currentUser.email);
              const isOpen = noteEventId === occ.id;
              return (
                <article key={occ.id + occ.occurrenceStart} className="rounded-lg border border-border-subtle bg-bg-panel p-3" style={{ borderLeft: `3px solid ${color}` }}>
                  <button type="button" onClick={() => onOpen(occ)} className="block w-full text-left">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-medium text-text-primary">{occ.title}</span>
                      {occ.isRecurringInstance ? <RepeatIcon size={12} className="shrink-0 text-text-muted" /> : null}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-text-secondary">
                      <ClockIcon size={12} />
                      {occ.allDay ? "All day" : `${formatTime(s, timeFormat)} – ${formatTime(e, timeFormat)}`}
                      <span className="rounded px-1 py-px text-[10px] font-medium" style={{ background: tint(color, 0.16), color }}>{occ.showAs}</span>
                    </span>
                    {occ.location ? <span className="mt-0.5 flex items-center gap-1 text-xs text-text-muted"><PinIcon size={12} />{occ.location}</span> : null}
                  </button>

                  {occ.guests.length ? (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <UsersIcon size={13} className="text-text-muted" />
                      {occ.guests.map((g) => (
                        <Badge key={g.email} tone={g.rsvp === "accepted" ? "success" : g.rsvp === "declined" ? "danger" : g.rsvp === "maybe" ? "warn" : "neutral"}>
                          {g.name || g.email} · {g.rsvp}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  {myGuest ? (
                    <div className="mt-2 flex items-center gap-1.5" aria-label="Your RSVP">
                      <span className="text-xs text-text-muted">RSVP:</span>
                      {(["accepted", "maybe", "declined"] as const).map((st) => (
                        <button key={st} type="button" onClick={() => void rsvp(occ, st)} className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize transition-colors ${myGuest.rsvp === st ? "border-accent bg-accent text-white" : "border-border-strong text-text-secondary hover:bg-bg-hover"}`}>
                          {st === "accepted" ? "Yes" : st === "maybe" ? "Maybe" : "No"}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" onClick={() => setNoteEventId(isOpen ? null : occ.id)} className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline" aria-expanded={isOpen}>
                      <NoteIcon size={13} /> {isOpen ? "Hide notes" : "Meeting notes"}
                    </button>
                  </div>

                  {isOpen ? (
                    <div className="mt-2 flex flex-col gap-2 border-t border-border-subtle pt-2">
                      <input aria-label="Note title" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} className="w-full rounded-md border border-border-strong px-2 py-1 text-[13px] font-medium focus:border-accent focus:outline-none" placeholder="Note title" />
                      <Textarea aria-label="Note body" value={noteBody} onChange={(e) => setNoteBody(e.target.value)} rows={4} placeholder="Agenda, decisions, action items…" />
                      <div className="flex justify-end"><Button size="sm" variant="primary" loading={noteSaving} onClick={() => void saveNote()}>Save notes</Button></div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
