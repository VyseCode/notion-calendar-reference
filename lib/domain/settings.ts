import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Settings } from "@/models/Settings";
import type { SettingsDTO } from "./types";

export const patchSettingsSchema = z
  .object({
    weekStartsOn: z.union([z.literal(0), z.literal(1)]).optional(),
    defaultView: z.enum(["week", "month", "day", "schedule"]).optional(),
    timeFormat: z.enum(["24h", "12h"]).optional(),
    showWeekends: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export type PatchSettingsInput = z.infer<typeof patchSettingsSchema>;

function toDTO(doc: { weekStartsOn: number; defaultView: string; timeFormat: string; showWeekends: boolean }): SettingsDTO {
  return {
    weekStartsOn: (doc.weekStartsOn === 0 ? 0 : 1) as 0 | 1,
    defaultView: doc.defaultView as SettingsDTO["defaultView"],
    timeFormat: doc.timeFormat as SettingsDTO["timeFormat"],
    showWeekends: doc.showWeekends ?? true,
  };
}

export async function getSettings(userId: string): Promise<SettingsDTO> {
  await connectDB();
  const doc = await Settings.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { upsert: true, new: true }).lean();
  return toDTO(doc);
}

export async function patchSettings(userId: string, input: PatchSettingsInput): Promise<SettingsDTO> {
  await connectDB();
  const doc = await Settings.findOneAndUpdate({ userId }, { $set: input }, { new: true }).lean();
  if (!doc) return getSettings(userId);
  return toDTO(doc);
}
