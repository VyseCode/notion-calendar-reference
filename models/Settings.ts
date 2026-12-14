import { models, model, Schema, type Model, type InferSchemaType } from "mongoose";

const settingsSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    weekStartsOn: { type: Number, enum: [0, 1], default: 1 },
    defaultView: { type: String, enum: ["week", "month", "day", "schedule"], default: "week" },
    timeFormat: { type: String, enum: ["24h", "12h"], default: "24h" },
    showWeekends: { type: Boolean, default: true },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);

export type SettingsDoc = InferSchemaType<typeof settingsSchema>;
export const Settings: Model<SettingsDoc> = (models.Settings as Model<SettingsDoc>) ?? model<SettingsDoc>("Settings", settingsSchema);
