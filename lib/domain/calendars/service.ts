import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Calendar, type CalendarDoc } from "@/models/Calendar";
import { EventModel } from "@/models/Event";
import { NotePage } from "@/models/NotePage";
import { User } from "@/models/User";
import { forbidden, notFound } from "@/lib/errors";
import { publish } from "@/lib/events";
import type { CalendarDTO } from "../types";
import type { CreateCalendarInput, PatchCalendarInput, ShareCalendarInput } from "./schema";

type LeanCalendar = CalendarDoc & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };

export function myRoleFor(cal: LeanCalendar, userId: string): "owner" | "viewer" | "editor" {
  if (String(cal.ownerId) === userId) return "owner";
  const m = cal.members.find((x) => String(x.userId) === userId);
  return m ? m.role : "viewer";
}

export function canSeeCalendar(cal: LeanCalendar, userId: string): boolean {
  return String(cal.ownerId) === userId || cal.members.some((m) => String(m.userId) === userId);
}

export function canEditCalendar(cal: LeanCalendar, userId: string): boolean {
  const role = myRoleFor(cal, userId);
  return role === "owner" || role === "editor";
}

export function toCalendarDTO(cal: LeanCalendar, userId: string): CalendarDTO {
  return {
    id: String(cal._id),
    ownerId: String(cal.ownerId),
    name: cal.name,
    color: cal.color,
    description: cal.description ?? "",
    members: cal.members.map((m) => ({ userId: String(m.userId), email: m.email, role: m.role })),
    myRole: myRoleFor(cal, userId),
    createdAt: cal.createdAt.toISOString(),
    updatedAt: cal.updatedAt.toISOString(),
  };
}

export async function listCalendarsForUser(userId: string): Promise<CalendarDTO[]> {
  await connectDB();
  const docs = (await Calendar.find({ $or: [{ ownerId: userId }, { "members.userId": userId }] })
    .select("ownerId name color description members createdAt updatedAt")
    .sort({ createdAt: 1, _id: 1 })
    .lean()) as unknown as LeanCalendar[];
  return docs.map((d) => toCalendarDTO(d, userId));
}

export async function getVisibleCalendar(userId: string, calendarId: string): Promise<LeanCalendar> {
  await connectDB();
  const doc = (await Calendar.findById(calendarId).lean()) as unknown as LeanCalendar | null;
  if (!doc || !canSeeCalendar(doc, userId)) throw notFound("Calendar not found");
  return doc;
}

export async function createCalendar(userId: string, input: CreateCalendarInput): Promise<CalendarDTO> {
  await connectDB();
  const created = await Calendar.create({ ownerId: userId, name: input.name, color: input.color as never, description: input.description, members: [] });
  publish({ type: "calendar.created", entity: "calendar", entityId: String(created._id), version: 1, occurredAt: new Date().toISOString(), actorId: userId });
  const lean = created.toObject() as unknown as LeanCalendar;
  return toCalendarDTO(lean, userId);
}

export async function patchCalendar(userId: string, calendarId: string, input: PatchCalendarInput): Promise<CalendarDTO> {
  const cal = await getVisibleCalendar(userId, calendarId);
  if (!canEditCalendar(cal, userId)) throw forbidden("You do not have permission to edit this calendar");
  await connectDB();
  const updated = (await Calendar.findByIdAndUpdate(calendarId, { $set: input }, { new: true }).lean()) as unknown as LeanCalendar;
  publish({ type: "calendar.updated", entity: "calendar", entityId: calendarId, version: 2, occurredAt: new Date().toISOString(), actorId: userId });
  return toCalendarDTO(updated, userId);
}

export async function deleteCalendar(userId: string, calendarId: string): Promise<void> {
  const cal = await getVisibleCalendar(userId, calendarId);
  if (String(cal.ownerId) !== userId) throw forbidden("Only the calendar owner can delete it");
  await connectDB();
  const eventIds = await EventModel.find({ calendarId }).select("_id").lean();
  const ids = eventIds.map((e) => e._id);
  if (ids.length) await NotePage.deleteMany({ eventId: { $in: ids } });
  await EventModel.deleteMany({ calendarId });
  await Calendar.findByIdAndDelete(calendarId);
  publish({ type: "calendar.deleted", entity: "calendar", entityId: calendarId, version: 3, occurredAt: new Date().toISOString(), actorId: userId });
}

export async function shareCalendar(userId: string, calendarId: string, input: ShareCalendarInput): Promise<CalendarDTO> {
  const cal = await getVisibleCalendar(userId, calendarId);
  if (String(cal.ownerId) !== userId) throw forbidden("Only the calendar owner can share it");
  await connectDB();
  const target = await User.findOne({ email: input.email }).select("_id email").lean();
  if (!target) throw notFound("No Daypage user with that email");
  if (String(target._id) === userId) throw forbidden("You already own this calendar");
  const members = cal.members.filter((m) => String(m.userId) !== String(target._id));
  members.push({ userId: target._id as never, email: target.email, role: input.role } as never);
  const updated = (await Calendar.findByIdAndUpdate(calendarId, { $set: { members } }, { new: true }).lean()) as unknown as LeanCalendar;
  publish({ type: "calendar.shared", entity: "calendar", entityId: calendarId, version: 2, occurredAt: new Date().toISOString(), actorId: userId });
  return toCalendarDTO(updated, userId);
}

export async function unshareCalendar(userId: string, calendarId: string, memberUserId: string): Promise<CalendarDTO> {
  const cal = await getVisibleCalendar(userId, calendarId);
  if (String(cal.ownerId) !== userId) throw forbidden("Only the calendar owner can manage sharing");
  await connectDB();
  const members = cal.members.filter((m) => String(m.userId) !== memberUserId);
  const updated = (await Calendar.findByIdAndUpdate(calendarId, { $set: { members } }, { new: true }).lean()) as unknown as LeanCalendar;
  return toCalendarDTO(updated, userId);
}

/** Calendar ids the user can see (own + shared), optionally filtered. */
export async function visibleCalendarIds(userId: string, only?: string[]): Promise<string[]> {
  await connectDB();
  const docs = await Calendar.find({ $or: [{ ownerId: userId }, { "members.userId": userId }] }).select("_id").lean();
  const all = docs.map((d) => String(d._id));
  if (!only || only.length === 0) return all;
  const allowed = new Set(all);
  return only.filter((id) => allowed.has(id));
}
