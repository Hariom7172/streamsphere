import mongoose, { Schema } from "mongoose";

const id = Schema.Types.ObjectId;
const report = new Schema({
  reporter: { type: id, required: true }, subjectOwner: { type: id, required: true },
  targetType: { type: String, enum: ["video", "user", "comment"], required: true },
  targetId: { type: id, required: true },
  category: { type: String, enum: ["spam", "abuse", "rights", "safety", "other"], required: true },
  reason: { type: String, maxlength: 800 }, evidence: String,
  status: { type: String, enum: ["open", "actioned", "dismissed", "appealed", "upheld", "restored"], default: "open" },
  appeal: String, pending: String,
  history: [{ actor: id, action: String, note: String, at: { type: Date, default: Date.now } }],
}, { timestamps: true });
report.index({ status: 1, updatedAt: -1 });
report.index({ reporter: 1, targetType: 1, targetId: 1 }, { unique: true, partialFilterExpression: { status: "open" } });
report.index({ subjectOwner: 1, status: 1 });
export const Report = mongoose.model("Report", report);
