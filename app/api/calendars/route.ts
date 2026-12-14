import { requireUser } from "@/lib/auth";
import { createCalendarSchema } from "@/lib/domain/calendars/schema";
import { createCalendar, listCalendarsForUser } from "@/lib/domain/calendars/service";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    const calendars = await listCalendarsForUser(user.id);
    return ok({ calendars });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const input = createCalendarSchema.parse(await req.json().catch(() => null));
    const calendar = await createCalendar(user.id, input);
    return ok({ calendar }, 201);
  } catch (err) {
    return errorResponse(err);
  }
}
