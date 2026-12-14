import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { EventModel, type EventDoc } from "@/models/Event";
import { NotePage } from "@/models/NotePage";
import { User } from "@/models/User";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { publish } from "@/lib/events";
import { escapeRegex } from "@/lib/pagination";
import { canEditCalendar, getVisibleCalendar, visibleCalendarIds } from "../calendars/service";
import type { EventDTO, GuestDTO, OccurrenceDTO, RecurrenceDTO } from "../types";
import { expandOccurrences, type RecurrenceRule } from "./recurrence";
import type { CreateEventInput, PatchEventInput } from "./schema";

type LeanEvent = EventDoc & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };

function toRecurrenceDTO(r: LeanEvent["recurrence"]): RecurrenceDTO | null {
  if (!r) return null;
  return { freq: r.freq, interval: r.interval ?? 1, until: r.until ? new Date(r.until).toISOString() : null, count: r.count ?? null };
}

export function toEventDTO(ev: LeanEvent): EventDTO {
  return {
    id: String(ev._id),
    calendarId: String(ev.calendarId),
    ownerId: String(ev.ownerId),
    title: ev.title,
    description: ev.description ?? "",
    location: ev.location ?? "",
    start: new Date(ev.start).toISOString(),
    end: new Date(ev.end).toISOString(),
    allDay: ev.allDay ?? false,
    recurrence: toRecurrenceDTO(ev.recurrence),
    reminders: ev.reminders ?? [],
    guests: (ev.guests ?? []).map((g) => ({ userId: g.userId ? String(g.userId) : null, email: g.email, name: g.name ?? "", rsvp: g.rsvp })),
    showAs: ev.showAs ?? "busy",
    notePageId: ev.notePageId ? String(ev.notePageId) : null,
    createdAt: ev.createdAt.toISOString(),
    updatedAt: ev.updatedAt.toISOString(),
  };
}

async function hydrateGuests(guests: { email: string; name: string }[]): Promise<GuestDTO[]> {
  if (!guests.length) return [];
  await connectDB();
  const emails = guests.map((g) => g.email);
  const users = await User.find({ email: { $in: emails } }).select("_id email name").lean();
  const byEmail = new Map(users.map((u) => [u.email, u]));
  return guests.map((g) => {
    const u = byEmail.get(g.email);
    return { userId: u ? String(u._id) : null, email: g.email, name: g.name || (u?.name ?? ""), rsvp: "pending" as const };
  });
}

export async function createEvent(userId: string, input: CreateEventInput): Promise<EventDTO> {
  const cal = await getVisibleCalendar(userId, input.calendarId);
  if (!canEditCalendar(cal, userId)) throw forbidden("You do not have permission to add events to this calendar");
  await connectDB();
  const guests = await hydrateGuests(input.guests);
  const created = await EventModel.create({
    calendarId: input.calendarId,
    ownerId: userId,
    title: input.title,
    description: input.description,
    location: input.location,
    start: new Date(input.start),
    end: new Date(input.end),
    allDay: input.allDay,
    recurrence: input.recurrence ? { freq: input.recurrence.freq, interval: input.recurrence.interval, until: input.recurrence.until ? new Date(input.recurrence.until) : null, count: input.recurrence.count } : null,
    reminders: input.reminders,
    guests,
    showAs: input.showAs,
  });
  publish({ type: "event.created", entity: "event", entityId: String(created._id), version: 1, occurredAt: new Date().toISOString(), actorId: userId });
  return toEventDTO(created.toObject() as unknown as LeanEvent);
}

export async function getVisibleEvent(userId: string, eventId: string, userEmail?: string): Promise<LeanEvent> {
  await connectDB();
  const doc = (await EventModel.findById(eventId).lean()) as unknown as LeanEvent | null;
  if (!doc) throw notFound("Event not found");
  const cal = await getVisibleCalendar(userId, String(doc.calendarId)).catch(() => null);
  if (cal) return doc;
  // Guests invited to the event can see it (to RSVP / read notes) even without calendar membership.
  const email = userEmail ?? "";
  if (email && (doc.guests ?? []).some((g) => g.email === email)) return doc;
  throw notFound("Event not found");
}

export async function patchEvent(userId: string, eventId: string, input: PatchEventInput): Promise<EventDTO> {
  const ev = await getVisibleEvent(userId, eventId);
  const cal = await getVisibleCalendar(userId, String(ev.calendarId));
  if (!canEditCalendar(cal, userId) && String(ev.ownerId) !== userId) throw forbidden("You do not have permission to edit this event");

  const set: Record<string, unknown> = {};
  if (input.calendarId !== undefined) {
    const target = await getVisibleCalendar(userId, input.calendarId);
    if (!canEditCalendar(target, userId)) throw forbidden("You do not have permission to move events to that calendar");
    set.calendarId = input.calendarId;
  }
  if (input.title !== undefined) set.title = input.title;
  if (input.description !== undefined) set.description = input.description;
  if (input.location !== undefined) set.location = input.location;
  if (input.start !== undefined) set.start = new Date(input.start);
  if (input.end !== undefined) set.end = new Date(input.end);
  if (input.allDay !== undefined) set.allDay = input.allDay;
  if (input.showAs !== undefined) set.showAs = input.showAs;
  if (input.reminders !== undefined) set.reminders = input.reminders;
  if (input.recurrence !== undefined) {
    set.recurrence = input.recurrence ? { freq: input.recurrence.freq, interval: input.recurrence.interval, until: input.recurrence.until ? new Date(input.recurrence.until) : null, count: input.recurrence.count } : null;
  }
  if (input.guests !== undefined) set.guests = await hydrateGuests(input.guests);

  const start = (set.start as Date | undefined) ?? new Date(ev.start);
  const end = (set.end as Date | undefined) ?? new Date(ev.end);
  if (end.getTime() <= start.getTime()) throw badRequest("end must be after start");

  await connectDB();
  const updated = (await EventModel.findByIdAndUpdate(eventId, { $set: set }, { new: true }).lean()) as unknown as LeanEvent;
  publish({ type: "event.updated", entity: "event", entityId: eventId, version: 2, occurredAt: new Date().toISOString(), actorId: userId });
  return toEventDTO(updated);
}

export async function deleteEvent(userId: string, eventId: string): Promise<void> {
  const ev = await getVisibleEvent(userId, eventId);
  const cal = await getVisibleCalendar(userId, String(ev.calendarId));
  if (!canEditCalendar(cal, userId) && String(ev.ownerId) !== userId) throw forbidden("You do not have permission to delete this event");
  await connectDB();
  await NotePage.deleteOne({ eventId });
  await EventModel.findByIdAndDelete(eventId);
  publish({ type: "event.deleted", entity: "event", entityId: eventId, version: 3, occurredAt: new Date().toISOString(), actorId: userId });
}

export async function rsvpToEvent(userId: string, userEmail: string, eventId: string, status: "accepted" | "declined" | "maybe" | "pending"): Promise<EventDTO> {
  const ev = await getVisibleEvent(userId, eventId, userEmail);
  const guests = (ev.guests ?? []).map((g) => ({ userId: g.userId ? String(g.userId) : null, email: g.email, name: g.name ?? "", rsvp: g.rsvp }));
  const idx = guests.findIndex((g) => g.email === userEmail);
  if (idx === -1) throw forbidden("You are not a guest on this event");
  guests[idx] = { ...guests[idx], rsvp: status };
  await connectDB();
  const updated = (await EventModel.findByIdAndUpdate(eventId, { $set: { guests } }, { new: true }).lean()) as unknown as LeanEvent;
  publish({ type: "event.rsvp", entity: "event", entityId: eventId, version: 2, occurredAt: new Date().toISOString(), actorId: userId });
  return toEventDTO(updated);
}

export interface RangeOptions {
  from: Date;
  to: Date;
  calendarIds?: string[];
}

export async function listOccurrencesInRange(userId: string, opts: RangeOptions): Promise<OccurrenceDTO[]> {
  await connectDB();
  const calIds = await visibleCalendarIds(userId, opts.calendarIds);
  if (!calIds.length) return [];
  // Candidate events: start before `to` and (end after `from` OR recurring with start before `to`).
  // Recurring series may start long before the window, so fetch by start < to and expand server-side (bounded).
  const docs = (await EventModel.find({ calendarId: { $in: calIds }, start: { $lt: opts.to } })
    .select("calendarId ownerId title description location start end allDay recurrence reminders guests showAs notePageId createdAt updatedAt")
    .sort({ start: 1, _id: 1 })
    .limit(500)
    .lean()) as unknown as LeanEvent[];

  const out: OccurrenceDTO[] = [];
  for (const doc of docs) {
    const dto = toEventDTO(doc);
    const rule: RecurrenceRule | null = doc.recurrence
      ? { freq: doc.recurrence.freq, interval: doc.recurrence.interval ?? 1, until: doc.recurrence.until ? new Date(doc.recurrence.until) : null, count: doc.recurrence.count ?? null }
      : null;
    const occs = expandOccurrences(new Date(doc.start), new Date(doc.end), rule, opts.from, opts.to);
    for (const occ of occs) {
      out.push({ ...dto, occurrenceStart: occ.start.toISOString(), occurrenceEnd: occ.end.toISOString(), isRecurringInstance: Boolean(rule) });
    }
  }
  out.sort((a, b) => a.occurrenceStart.localeCompare(b.occurrenceStart) || a.id.localeCompare(b.id));
  return out.slice(0, 1000);
}

export async function searchEvents(userId: string, q: string, limit = 50): Promise<EventDTO[]> {
  await connectDB();
  const calIds = await visibleCalendarIds(userId);
  if (!calIds.length) return [];
  const rx = new RegExp(escapeRegex(q.slice(0, 100)), "i");
  const docs = (await EventModel.find({ calendarId: { $in: calIds }, $or: [{ title: rx }, { description: rx }, { location: rx }] })
    .select("calendarId ownerId title description location start end allDay recurrence reminders guests showAs notePageId createdAt updatedAt")
    .sort({ start: -1, _id: -1 })
    .limit(Math.min(Math.max(limit, 1), 50))
    .lean()) as unknown as LeanEvent[];
  return docs.map(toEventDTO);
}
