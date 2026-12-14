import { z } from "zod";

export const patchNoteSchema = z
  .object({
    title: z.string().trim().max(200).optional(),
    body: z.string().max(20000).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export type PatchNoteInput = z.infer<typeof patchNoteSchema>;
