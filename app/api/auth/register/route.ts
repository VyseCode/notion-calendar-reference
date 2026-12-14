import { registerSchema } from "@/lib/domain/auth/schema";
import { registerUser } from "@/lib/domain/auth/service";
import { setSessionCookie } from "@/lib/auth";
import { ok, errorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const input = registerSchema.parse(body);
    const { user, session } = await registerUser(input);
    await setSessionCookie(session);
    return ok({ user }, 201);
  } catch (err) {
    return errorResponse(err);
  }
}
