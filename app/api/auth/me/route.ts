import { getSessionUser } from "@/lib/auth";
import { getUserById } from "@/lib/domain/auth/service";
import { ok, errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return ok({ user: null });
    const user = await getUserById(session.id);
    return ok({ user });
  } catch (err) {
    return errorResponse(err);
  }
}
