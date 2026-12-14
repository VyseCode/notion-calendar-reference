import { z } from "zod";
import { CALENDAR_COLORS } from "@/models/Calendar";

const colorEnum = z.enum(CALENDAR_COLORS as unknown as [string, ...string[]]);

export const createCalendarSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    color: colorEnum.default("#2383e2"),
    description: z.string().trim().max(500).default(""),
  })
  .strict();

export const patchCalendarSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    color: colorEnum.optional(),
    description: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export const shareCalendarSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    role: z.enum(["viewer", "editor"]),
  })
  .strict();

export type CreateCalendarInput = z.infer<typeof createCalendarSchema>;
export type PatchCalendarInput = z.infer<typeof patchCalendarSchema>;
export type ShareCalendarInput = z.infer<typeof shareCalendarSchema>;
