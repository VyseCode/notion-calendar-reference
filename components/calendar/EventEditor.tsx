"use client";

import { useEffect, useMemo, useState } from "react";
import type { CalendarDTO, OccurrenceDTO } from "@/lib/domain/types";
import { api, ApiClientError } from "@/lib/api-client";
import { Modal, Button, Field, Input, Textarea, Select, Checkbox } from "@/components/ui/primitives";
import { BellIcon, PinIcon, RepeatIcon, UsersIcon } from "@/components/icons";
import { parseLocalInput, toLocalDateValue, toLocalInputValue } from "@/lib/domain/events/dates";

export interface EditorDraft {
  calendarId: string;
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  allDay: boolean;
  recurrence: "none" | "daily" | "weekly" | "monthly";
  recurrenceUntil: string;
  reminders: number[];
  guestsText: string;
  showAs: "busy" | "free";
}

export function blankDraft(calendarId: string, start: Date, end: Date, allDay = false): EditorDraft {
  return {
    calendarId,
    title: "",
    description: "",
    location: "",
    start: allDay ? toLocalDateValue(start) : toLocalInputValue(start),
    end: allDay ? toLocalDateValue(end) : toLocalInputValue(end),
    allDay,
    recurrence: "none",
    recurrenceUntil: "",
    reminders: [900],
    guestsText: "",
    showAs: "busy",
  };
}

export function draftFromOccurrence(occ: OccurrenceDTO): EditorDraft {
  return {
    calendarId: occ.calendarId,
    title: occ.title,
    description: occ.description,
    location: occ.location,
    start: occ.allDay ? toLocalDateValue(new Date(occ.start)) : toLocalInputValue(new Date(occ.start)),
    end: occ.allDay ? toLocalDateValue(new Date(occ.end)) : toLocalInputValue(new Date(occ.end)),
    allDay: occ.allDay,
    recurrence: occ.recurrence?.freq ?? "none",
    recurrenceUntil: occ.recurrence?.until ? toLocalDateValue(new Date(occ.recurrence.until)) : "",
    reminders: occ.reminders ?? [],
    guestsText: occ.guests.map((g) => g.email).join(", "),
    showAs: occ.showAs,
  };
}

const REMINDER_OPTIONS: { label: string; seconds: number }[] = [
  { label: "At time of event", seconds: 0 },
  { label: "5 minutes before", seconds: 300 },
  { label: "15 minutes before", seconds: 900 },
  { label: "30 minutes before", seconds: 1800 },
  { label: "1 hour before", seconds: 3600 },
  { label: "1 day before", seconds: 86400 },
];

interface Props {
  open: boolean;
  mode: "create" | "edit";
  draft: EditorDraft;
  calendars: CalendarDTO[];
  canEditCalendars: Set<string>;
  onClose: () => void;
  onSaved: (msg: string) => void;
  onError: (msg: string) => void;
  eventId?: string;
  onDeleted?: () => void;
}

export function EventEditor({ open, mode, draft: initial, calendars, canEditCalendars, onClose, onSaved, onError, eventId, onDeleted }: Props) {
  const [draft, setDraft] = useState<EditorDraft>(initial);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = setTimeout(() => { if (!cancelled) { setDraft(initial); setFieldError(null); } }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [open, initial]);

  const editableCalendars = useMemo(() => calendars.filter((c) => canEditCalendars.has(c.id)), [calendars, canEditCalendars]);

  const set = <K extends keyof EditorDraft>(key: K, value: EditorDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const buildPayload = () => {
    const startDate = draft.allDay ? new Date(`${draft.start}T00:00:00`) : parseLocalInput(draft.start);
    const endDate = draft.allDay ? new Date(`${draft.end}T00:00:00`) : parseLocalInput(draft.end);
    if (draft.allDay) endDate.setDate(endDate.getDate() + 1); // exclusive end for all-day storage
    const guests = draft.guestsText.split(",").map((s) => s.trim()).filter(Boolean).map((email) => ({ email, name: "" }));
    return {
      calendarId: draft.calendarId,
      title: draft.title.trim(),
      description: draft.description,
      location: draft.location,
      start: startDate.toISOString(),
      end: endDate.toISOString(),
      allDay: draft.allDay,
      recurrence: draft.recurrence === "none" ? null : {
        freq: draft.recurrence,
        interval: 1,
        until: draft.recurrenceUntil ? new Date(`${draft.recurrenceUntil}T23:59:59`).toISOString() : null,
        count: null,
      },
      reminders: draft.reminders,
      guests,
      showAs: draft.showAs,
    };
  };

  const handleSave = async () => {
    setFieldError(null);
    if (!draft.title.trim()) { setFieldError("Title is required"); return; }
    if (!draft.calendarId) { setFieldError("Pick a calendar"); return; }
    const payload = buildPayload();
    if (new Date(payload.end).getTime() <= new Date(payload.start).getTime()) { setFieldError("End must be after start"); return; }
    setSaving(true);
    try {
      if (mode === "create") {
        await api.post("/api/events", payload);
        onSaved("Event created");
      } else if (eventId) {
        await api.patch(`/api/events/${eventId}`, payload);
        onSaved("Event updated");
      }
      onClose();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Could not save event";
      setFieldError(msg);
      onError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!eventId) return;
    setDeleting(true);
    try {
      await api.del(`/api/events/${eventId}`);
      onSaved("Event deleted");
      onDeleted?.();
      onClose();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : "Could not delete event");
    } finally {
      setDeleting(false);
    }
  };

  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} title={mode === "create" ? "New event" : "Edit event"} wide>
      <div className="flex flex-col gap-3">
        <Input aria-label="Event title" placeholder="Add title" value={draft.title} onChange={(e) => set("title", e.target.value)} className="border-none px-1 text-base font-medium shadow-none focus:ring-0" autoFocus />
        {fieldError ? <p className="text-xs text-danger" role="alert">{fieldError}</p> : null}

        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="Calendar" value={draft.calendarId} onChange={(e) => set("calendarId", e.target.value)} className="w-auto min-w-[160px]">
            {editableCalendars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            {editableCalendars.length === 0 ? <option value="">No editable calendars</option> : null}
          </Select>
          <Checkbox checked={draft.allDay} onChange={(v) => set("allDay", v)} label="All day" ariaLabel="All day" />
          <Select aria-label="Show as" value={draft.showAs} onChange={(e) => set("showAs", e.target.value as "busy" | "free")} className="w-auto">
            <option value="busy">Busy</option>
            <option value="free">Free</option>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {draft.allDay ? (
            <>
              <Field label="Start date" htmlFor="ev-start"><Input id="ev-start" type="date" value={draft.start} onChange={(e) => set("start", e.target.value)} /></Field>
              <Field label="End date" htmlFor="ev-end"><Input id="ev-end" type="date" value={draft.end} onChange={(e) => set("end", e.target.value)} /></Field>
            </>
          ) : (
            <>
              <Field label="Start" htmlFor="ev-start"><Input id="ev-start" type="datetime-local" value={draft.start} onChange={(e) => set("start", e.target.value)} /></Field>
              <Field label="End" htmlFor="ev-end"><Input id="ev-end" type="datetime-local" value={draft.end} onChange={(e) => set("end", e.target.value)} /></Field>
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field label="Repeat" htmlFor="ev-rec">
            <div className="relative">
              <RepeatIcon size={14} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-text-muted" />
              <Select id="ev-rec" value={draft.recurrence} onChange={(e) => set("recurrence", e.target.value as EditorDraft["recurrence"])} className="pl-7">
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </Select>
            </div>
          </Field>
          {draft.recurrence !== "none" ? (
            <Field label="Repeat until" htmlFor="ev-until"><Input id="ev-until" type="date" value={draft.recurrenceUntil} onChange={(e) => set("recurrenceUntil", e.target.value)} /></Field>
          ) : <span />}
        </div>

        <Field label="Location" htmlFor="ev-loc">
          <div className="relative">
            <PinIcon size={14} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-text-muted" />
            <Input id="ev-loc" placeholder="Add location" value={draft.location} onChange={(e) => set("location", e.target.value)} className="pl-7" />
          </div>
        </Field>

        <Field label="Description" htmlFor="ev-desc">
          <Textarea id="ev-desc" placeholder="Add description" rows={3} value={draft.description} onChange={(e) => set("description", e.target.value)} />
        </Field>

        <Field label="Guests (comma-separated emails)" htmlFor="ev-guests" hint="Guests can RSVP from the event details.">
          <div className="relative">
            <UsersIcon size={14} className="pointer-events-none absolute left-2 top-2.5 text-text-muted" />
            <Input id="ev-guests" placeholder="name@example.test" value={draft.guestsText} onChange={(e) => set("guestsText", e.target.value)} className="pl-7" />
          </div>
        </Field>

        <div>
          <span className="mb-1 flex items-center gap-1.5 text-xs font-medium text-text-secondary"><BellIcon size={14} /> Reminders</span>
          <div className="flex flex-wrap gap-1.5">
            {REMINDER_OPTIONS.map((opt) => {
              const active = draft.reminders.includes(opt.seconds);
              return (
                <button key={opt.seconds} type="button" aria-pressed={active} onClick={() => set("reminders", active ? draft.reminders.filter((r) => r !== opt.seconds) : [...draft.reminders, opt.seconds])} className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${active ? "border-accent bg-accent/10 text-accent" : "border-border-strong text-text-secondary hover:bg-bg-hover"}`}>
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-1 flex items-center justify-between border-t border-border-subtle pt-3">
          <div>
            {mode === "edit" ? <Button variant="dangerGhost" size="sm" loading={deleting} onClick={handleDelete}>Delete event</Button> : null}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={handleSave}>{mode === "create" ? "Create event" : "Save changes"}</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
