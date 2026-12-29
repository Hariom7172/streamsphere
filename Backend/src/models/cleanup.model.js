import mongoose, { Schema } from "mongoose";
const job = new Schema({
  videoId: Schema.Types.ObjectId, owner: Schema.Types.ObjectId,
  assets: [{ _id: false, id: String, delivery: String, type: { type: String, enum: ["video", "image"] } }],
  attempts: { type: Number, default: 0 }, due: { type: Date, default: Date.now },
  lease: String, failed: { type: Boolean, default: false },
}, { timestamps: true });
job.index({ failed: 1, due: 1 });
export const Cleanup = mongoose.model("Cleanup", job);
