import { z } from "zod";

const schema = z.object({
  MONGODB_URI: z.string().min(10),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().min(1).max(65535).default(4019),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => i.path.join(".") + ": " + i.message).join("; ")}`);
  }
  cached = parsed.data;
  return cached;
}
