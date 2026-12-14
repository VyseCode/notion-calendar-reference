import { requireUser } from "@/lib/auth";
import { searchEvents } from "@/lib/domain/events/service";
import { badRequest, ok, errorResponse } from "@/lib/errors";
import { clampLimit } from "@/lib/pagination";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    if (q.length < 2) throw badRequest("Search query must be at least 2 characters");
    const limit = clampLimit(url.searchParams.get("limit"), 50, 50);
    const events = await searchEvents(user.id, q, limit);
    return ok({ events, query: q });
  } catch (err) {
    return errorResponse(err);
  }
}
