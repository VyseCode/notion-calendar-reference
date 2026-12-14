import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { NotePage, type NotePageDoc } from "@/models/NotePage";
import { getVisibleEvent } from "../events/service";
import { notFound } from "@/lib/errors";
import type { NotePageDTO } from "../types";

type LeanNote = NotePageDoc & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };

export function toNoteDTO(n: LeanNote): NotePageDTO {
  return { id: String(n._id), eventId: String(n.eventId), title: n.title ?? "", body: n.body ?? "", updatedAt: n.updatedAt.toISOString() };
}

export async function getOrCreateNote(userId: string, eventId: string): Promise<NotePageDTO> {
  const ev = await getVisibleEvent(userId, eventId);
  await connectDB();
  let doc = (await NotePage.findOne({ eventId }).lean()) as unknown as LeanNote | null;
  if (!doc) {
    const created = await NotePage.create({ eventId, ownerId: userId, title: ev.title ? `${ev.title} — notes` : "Meeting notes", body: "" });
    doc = created.toObject() as unknown as LeanNote;
  }
  return toNoteDTO(doc);
}

export async function patchNote(userId: string, eventId: string, input: { title?: string; body?: string }): Promise<NotePageDTO> {
  await getVisibleEvent(userId, eventId);
  await connectDB();
  const existing = await NotePage.findOne({ eventId }).lean();
  if (!existing) throw notFound("Note page not found — open the notes tab first");
  const set: Record<string, string> = {};
  if (input.title !== undefined) set.title = input.title;
  if (input.body !== undefined) set.body = input.body;
  const updated = (await NotePage.findOneAndUpdate({ eventId }, { $set: set }, { new: true }).lean()) as unknown as LeanNote;
  return toNoteDTO(updated);
}
