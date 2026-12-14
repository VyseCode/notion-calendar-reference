import { models, model, Schema, type Model, type InferSchemaType } from "mongoose";

const notePageSchema = new Schema(
  {
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, unique: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200, default: "" },
    body: { type: String, default: "", trim: true, maxlength: 20000 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);

export type NotePageDoc = InferSchemaType<typeof notePageSchema>;
export const NotePage: Model<NotePageDoc> = (models.NotePage as Model<NotePageDoc>) ?? model<NotePageDoc>("NotePage", notePageSchema);
