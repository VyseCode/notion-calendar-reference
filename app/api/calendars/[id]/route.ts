import { requireUser } from "@/lib/auth";
import { patchCalendarSchema } from "@/lib/domain/calendars/schema";
import { deleteCalendar, patchCalendar } from "@/lib/domain/calendars/service";
import { objectId } from "@/lib/domain/events/schema";
import { ok, errorResponse } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = ctx.params instanceof Promise ? await ctx.params : (ctx.params as { id: string });
    objectId.parse(id);
    const input = patchCalendarSchema.parse(await req.json().catch(() => null));
    const calendar = await patchCalendar(user.id, id, input);
    return ok({ calendar });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    await deleteCalendar(user.id, id);
    return ok({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
