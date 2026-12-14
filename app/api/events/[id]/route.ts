import { requireUser } from "@/lib/auth";
import { objectId, patchEventSchema } from "@/lib/domain/events/schema";
import { deleteEvent, patchEvent } from "@/lib/domain/events/service";
import { ok, errorResponse } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const input = patchEventSchema.parse(await req.json().catch(() => null));
    const event = await patchEvent(user.id, id, input);
    return ok({ event });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    await deleteEvent(user.id, id);
    return ok({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
