import { models, model, Schema, type Model, type InferSchemaType } from "mongoose";

export const CALENDAR_COLORS = ["#2383e2", "#2f9e6e", "#d9930d", "#d6456b", "#7b5ea7", "#0f8b8d", "#787774"] as const;

const memberSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    role: { type: String, enum: ["viewer", "editor"], required: true },
  },
  { _id: false },
);

const calendarSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    color: { type: String, required: true, enum: [...CALENDAR_COLORS], default: "#2383e2" },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    members: { type: [memberSchema], default: [] },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);

calendarSchema.index({ ownerId: 1, createdAt: -1, _id: -1 });
calendarSchema.index({ "members.userId": 1 });

export type CalendarDoc = InferSchemaType<typeof calendarSchema>;
export const Calendar: Model<CalendarDoc> = (models.Calendar as Model<CalendarDoc>) ?? model<CalendarDoc>("Calendar", calendarSchema);
