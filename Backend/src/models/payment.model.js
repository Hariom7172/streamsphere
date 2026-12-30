import mongoose, { Schema } from "mongoose";

const order = new Schema({
  user: { type: Schema.Types.ObjectId, required: true, ref: "User" },
  planId: { type: String, enum: ["plus", "pro"], immutable: true },
  amount: { type: Number, required: true }, currency: { type: String, default: "INR" },
  orderId: { type: String, unique: true, sparse: true },
  paymentId: { type: String, unique: true, sparse: true },
  state: { type: String, default: "creating",
    enum: ["creating","pending","cancelled","failed","captured","refunded","expired"] },
  open: { type: Boolean, default: true },
  expiresAt: Date, checkedAt: Date,
}, { timestamps: true });
order.index({ user: 1, open: 1 }, { unique: true, partialFilterExpression: { open: true } });
order.index({ user: 1, createdAt: -1 });
order.index({ open: 1, checkedAt: 1 });
export const Payment = mongoose.model("Payment", order);

const event = new Schema({
  externalId: { type: String, required: true, unique: true },
  done: Boolean, kind: String, digest: String,
}, { timestamps: true });
export const PaymentEvent = mongoose.model("PaymentEvent", event);
