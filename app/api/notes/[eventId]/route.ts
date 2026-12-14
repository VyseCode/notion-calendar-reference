import { requireUser } from "@/lib/auth";
import { patchNoteSchema } from "@/lib/domain/notes/schema";
import { getOrCreateNote, patchNote } from "@/lib/domain/notes/service";
import { objectId } from "@/lib/domain/events/schema";
import { ok, errorResponse } from "@/lib/errors";

export async function GET(_req: Request, ctx: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser();
    const { eventId } = await ctx.params;
    objectId.parse(eventId);
    const note = await getOrCreateNote(user.id, eventId);
    return ok({ note });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser();
    const { eventId } = await ctx.params;
    objectId.parse(eventId);
    const input = patchNoteSchema.parse(await req.json().catch(() => null));
    const note = await patchNote(user.id, eventId, input);
    return ok({ note });
  } catch (err) {
    return errorResponse(err);
  }
}
