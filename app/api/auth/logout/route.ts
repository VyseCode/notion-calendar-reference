import { clearSessionCookie } from "@/lib/auth";
import { ok, errorResponse } from "@/lib/errors";

export async function POST() {
  try {
    await clearSessionCookie();
    return ok({ loggedOut: true });
  } catch (err) {
    return errorResponse(err);
  }
}
