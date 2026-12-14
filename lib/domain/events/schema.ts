import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const recurrenceSchema = z
  .object({
    freq: z.enum(["daily", "weekly", "monthly"]),
    interval: z.number().int().min(1).max(12).default(1),
    until: z.string().datetime().nullable().default(null),
    count: z.number().int().min(1).max(366).nullable().default(null),
  })
  .strict();

export const guestSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    name: z.string().trim().max(80).default(""),
  })
  .strict();

const baseEvent = {
  calendarId: objectId,
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).default(""),
  location: z.string().trim().max(300).default(""),
  start: z.string().datetime(),
  end: z.string().datetime(),
  allDay: z.boolean().default(false),
  recurrence: recurrenceSchema.nullable().default(null),
  reminders: z.array(z.number().int().min(0).max(604800)).max(5).default([]),
  guests: z.array(guestSchema).max(50).default([]),
  showAs: z.enum(["busy", "free"]).default("busy"),
};

export const createEventSchema = z
  .object(baseEvent)
  .strict()
  .refine((v) => new Date(v.end).getTime() > new Date(v.start).getTime(), { message: "end must be after start", path: ["end"] });

export const patchEventSchema = z
  .object({
    calendarId: objectId.optional(),
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(5000).optional(),
    location: z.string().trim().max(300).optional(),
    start: z.string().datetime().optional(),
    end: z.string().datetime().optional(),
    allDay: z.boolean().optional(),
    recurrence: recurrenceSchema.nullable().optional(),
    reminders: z.array(z.number().int().min(0).max(604800)).max(5).optional(),
    guests: z.array(guestSchema).max(50).optional(),
    showAs: z.enum(["busy", "free"]).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export const rsvpSchema = z
  .object({ status: z.enum(["accepted", "declined", "maybe", "pending"]) })
  .strict();

export const rangeQuerySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
  calendarIds: z.string().max(2000).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type PatchEventInput = z.infer<typeof patchEventSchema>;
