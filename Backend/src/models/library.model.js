import mongoose, { Schema } from "mongoose";

const ref = (model, required = true) => ({ type: Schema.Types.ObjectId, ref: model, required });
const bookmark = new Schema({
  user: ref("User"), video: ref("Video"), later: { type: Boolean, default: false },
  position: { type: Number, min: 0, default: 0 }, playedAt: Date, savedAt: Date,
}, { timestamps: true });
bookmark.index({ user: 1, video: 1 }, { unique: true });
bookmark.index({ user: 1, later: 1, savedAt: -1, _id: -1 });
bookmark.index({ user: 1, playedAt: -1, _id: -1 });
export const Bookmark = mongoose.model("Bookmark", bookmark);

const notification = new Schema({
  recipient: ref("User"), actor: ref("User"), video: ref("Video", false),
  kind: { type: String, enum: ["subscription", "comment", "like"], required: true },
  read: { type: Boolean, default: false }, subject: { type: Schema.Types.ObjectId, required: true },
}, { timestamps: true });
notification.index({ recipient: 1, createdAt: -1, _id: -1 });
notification.index({ recipient: 1, actor: 1, kind: 1, subject: 1 }, { unique: true });
export const Notification = mongoose.model("Notification", notification);
