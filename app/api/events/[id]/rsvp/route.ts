import { requireUser } from "@/lib/auth";
import { objectId, rsvpSchema } from "@/lib/domain/events/schema";
import { rsvpToEvent } from "@/lib/domain/events/service";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const input = rsvpSchema.parse(await req.json().catch(() => null));
    const event = await rsvpToEvent(user.id, user.email, id, input.status);
    return ok({ event });
  } catch (err) {
    return errorResponse(err);
  }
}
