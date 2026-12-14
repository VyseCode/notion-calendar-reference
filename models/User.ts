import { models, model, Schema, type Model, type InferSchemaType } from "mongoose";

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    passwordHash: { type: String, required: true, select: false },
    color: { type: String, default: "#2383e2", maxlength: 16 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);

userSchema.index({ createdAt: -1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User: Model<UserDoc> = (models.User as Model<UserDoc>) ?? model<UserDoc>("User", userSchema);
