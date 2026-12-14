import { loginSchema } from "@/lib/domain/auth/schema";
import { loginUser } from "@/lib/domain/auth/service";
import { setSessionCookie } from "@/lib/auth";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const input = loginSchema.parse(body);
    const { user, session } = await loginUser(input);
    await setSessionCookie(session);
    return ok({ user });
  } catch (err) {
    return errorResponse(err);
  }
}
