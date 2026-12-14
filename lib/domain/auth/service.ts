import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { Settings } from "@/models/Settings";
import { hashPassword, verifyPassword, type SessionUser } from "@/lib/auth";
import { badRequest, conflict, unauthorized } from "@/lib/errors";
import type { PublicUser } from "../types";
import type { LoginInput, RegisterInput } from "./schema";

export function toPublicUser(doc: { _id: unknown; email: string; name: string; color?: string }): PublicUser {
  return { id: String(doc._id), email: doc.email, name: doc.name, color: doc.color ?? "#2383e2" };
}

export async function registerUser(input: RegisterInput): Promise<{ user: PublicUser; session: SessionUser }> {
  await connectDB();
  const existing = await User.findOne({ email: input.email }).select("_id").lean();
  if (existing) throw conflict("An account with this email already exists");
  const passwordHash = await hashPassword(input.password);
  const created = await User.create({ email: input.email, name: input.name, passwordHash });
  await Settings.findOneAndUpdate({ userId: created._id }, { $setOnInsert: { userId: created._id } }, { upsert: true, new: true });
  const user = toPublicUser(created.toObject());
  return { user, session: { id: user.id, email: user.email, name: user.name } };
}

export async function loginUser(input: LoginInput): Promise<{ user: PublicUser; session: SessionUser }> {
  await connectDB();
  const doc = await User.findOne({ email: input.email }).select("+passwordHash email name color").lean();
  if (!doc) throw unauthorized("Invalid email or password");
  const okPw = await verifyPassword(input.password, doc.passwordHash);
  if (!okPw) throw unauthorized("Invalid email or password");
  const user = toPublicUser(doc);
  return { user, session: { id: user.id, email: user.email, name: user.name } };
}

export async function getUserById(id: string): Promise<PublicUser | null> {
  await connectDB();
  const doc = await User.findById(id).select("email name color").lean();
  return doc ? toPublicUser(doc) : null;
}

export async function updateProfile(userId: string, name: string): Promise<PublicUser> {
  await connectDB();
  const trimmed = name.trim();
  if (!trimmed) throw badRequest("Name is required");
  const doc = await User.findByIdAndUpdate(userId, { $set: { name: trimmed } }, { new: true }).select("email name color").lean();
  if (!doc) throw unauthorized();
  return toPublicUser(doc);
}
