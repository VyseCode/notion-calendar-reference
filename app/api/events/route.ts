import { requireUser } from "@/lib/auth";
import { createEventSchema, rangeQuerySchema } from "@/lib/domain/events/schema";
import { createEvent, listOccurrencesInRange } from "@/lib/domain/events/service";
import { badRequest, ok, errorResponse } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const parsed = rangeQuerySchema.safeParse({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      calendarIds: url.searchParams.get("calendarIds") ?? undefined,
    });
    if (!parsed.success) throw badRequest("Query params from/to (ISO datetimes) are required", parsed.error.issues);
    const from = new Date(parsed.data.from);
    const to = new Date(parsed.data.to);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to.getTime() <= from.getTime()) {
      throw badRequest("Invalid range: to must be after from");
    }
    if (to.getTime() - from.getTime() > 366 * 24 * 3600 * 1000) throw badRequest("Range exceeds 366 days");
    const calendarIds = parsed.data.calendarIds ? parsed.data.calendarIds.split(",").filter(Boolean) : undefined;
    const events = await listOccurrencesInRange(user.id, { from, to, calendarIds });
    return ok({ events });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const input = createEventSchema.parse(await req.json().catch(() => null));
    const event = await createEvent(user.id, input);
    return ok({ event }, 201);
  } catch (err) {
    return errorResponse(err);
  }
}
