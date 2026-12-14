import { requireUser } from "@/lib/auth";
import { shareCalendarSchema } from "@/lib/domain/calendars/schema";
import { shareCalendar, unshareCalendar } from "@/lib/domain/calendars/service";
import { objectId } from "@/lib/domain/events/schema";
import { ok, errorResponse } from "@/lib/errors";
import { z } from "zod";

const unshareSchema = z.object({ userId: objectId }).strict();

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const input = shareCalendarSchema.parse(await req.json().catch(() => null));
    const calendar = await shareCalendar(user.id, id, input);
    return ok({ calendar });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = await req.json().catch(() => null);
    const { userId } = unshareSchema.parse(body);
    const calendar = await unshareCalendar(user.id, id, userId);
    return ok({ calendar });
  } catch (err) {
    return errorResponse(err);
  }
}
