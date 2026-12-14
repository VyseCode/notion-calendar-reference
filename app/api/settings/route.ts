import { requireUser } from "@/lib/auth";
import { getSettings, patchSettings, patchSettingsSchema } from "@/lib/domain/settings";
import { updateProfile } from "@/lib/domain/auth/service";
import { ok, errorResponse } from "@/lib/errors";
import { z } from "zod";

const profileSchema = z.object({ name: z.string().trim().min(1).max(80) }).strict();

export async function GET() {
  try {
    const user = await requireUser();
    const settings = await getSettings(user.id);
    return ok({ settings });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => null);
    // Profile name lives on User; calendar prefs live on Settings. Accept either shape.
    const raw = (body ?? {}) as Record<string, unknown>;
    let updatedUser = null;
    if (typeof raw.name === "string") {
      const { name } = profileSchema.parse({ name: raw.name });
      updatedUser = await updateProfile(user.id, name);
      delete raw.name;
    }
    let settings = await getSettings(user.id);
    if (Object.keys(raw).length > 0) {
      const input = patchSettingsSchema.parse(raw);
      settings = await patchSettings(user.id, input);
    }
    return ok({ settings, user: updatedUser });
  } catch (err) {
    return errorResponse(err);
  }
}
