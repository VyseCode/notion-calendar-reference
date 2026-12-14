import { requireUser } from "@/lib/auth";
import { buildDigest } from "@/lib/domain/events/digest";
import { listOccurrencesInRange } from "@/lib/domain/events/service";
import { badRequest, ok, errorResponse } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const weekRaw = url.searchParams.get("week");
    let weekStart: Date;
    if (weekRaw) {
      weekStart = new Date(weekRaw);
      if (Number.isNaN(weekStart.getTime())) throw badRequest("Invalid week date");
    } else {
      weekStart = new Date();
    }
    // Normalize to Monday 00:00 local
    const d = new Date(weekStart);
    d.setHours(0, 0, 0, 0);
    const dow = (d.getDay() + 6) % 7; // Mon=0
    d.setDate(d.getDate() - dow);
    const weekEnd = new Date(d);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const occurrences = await listOccurrencesInRange(user.id, { from: d, to: weekEnd });
    const digest = buildDigest(occurrences, d, weekEnd);
    return ok({ digest });
  } catch (err) {
    return errorResponse(err);
  }
}
