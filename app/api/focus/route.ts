import { requireUser } from "@/lib/auth";
import { suggestFocusBlocks } from "@/lib/domain/events/focus";
import { listOccurrencesInRange } from "@/lib/domain/events/service";
import { badRequest, ok, errorResponse } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const fromRaw = url.searchParams.get("from");
    const toRaw = url.searchParams.get("to");
    if (!fromRaw || !toRaw) throw badRequest("from and to query params are required");
    const from = new Date(fromRaw);
    const to = new Date(toRaw);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to.getTime() <= from.getTime()) throw badRequest("Invalid range");
    const occurrences = await listOccurrencesInRange(user.id, { from, to });
    const suggestions = suggestFocusBlocks(occurrences, from, to);
    return ok({ suggestions });
  } catch (err) {
    return errorResponse(err);
  }
}
