import { models, model, Schema, type Model, type InferSchemaType } from "mongoose";

const guestSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    name: { type: String, default: "", trim: true, maxlength: 80 },
    rsvp: { type: String, enum: ["pending", "accepted", "declined", "maybe"], default: "pending" },
  },
  { _id: false },
);

const recurrenceSchema = new Schema(
  {
    freq: { type: String, enum: ["daily", "weekly", "monthly"], required: true },
    interval: { type: Number, default: 1, min: 1, max: 12 },
    until: { type: Date, default: null },
    count: { type: Number, default: null, min: 1, max: 366 },
  },
  { _id: false },
);

const eventSchema = new Schema(
  {
    calendarId: { type: Schema.Types.ObjectId, ref: "Calendar", required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 200 },
    description: { type: String, default: "", trim: true, maxlength: 5000 },
    location: { type: String, default: "", trim: true, maxlength: 300 },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    allDay: { type: Boolean, default: false },
    recurrence: { type: recurrenceSchema, default: null },
    reminders: { type: [Number], default: [] },
    guests: { type: [guestSchema], default: [] },
    showAs: { type: String, enum: ["busy", "free"], default: "busy" },
    notePageId: { type: Schema.Types.ObjectId, ref: "NotePage", default: null },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);

eventSchema.index({ calendarId: 1, start: 1, _id: 1 });
eventSchema.index({ ownerId: 1, start: 1, _id: 1 });
eventSchema.index({ title: "text", description: "text", location: "text" });

export type EventDoc = InferSchemaType<typeof eventSchema>;
export const EventModel: Model<EventDoc> = (models.Event as Model<EventDoc>) ?? model<EventDoc>("Event", eventSchema);
