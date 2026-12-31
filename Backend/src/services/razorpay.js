import { termDays } from "../../viewer/plans.js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { ApiError } from "../utils/ApiError.js";
import { Payment } from "../models/payment.model.js";

export function settings() {
  const { APP_ENV, RAZORPAY_TEST_ENABLED, RAZORPAY_KEY_ID: key, RAZORPAY_KEY_SECRET: secret,
    RAZORPAY_WEBHOOK_SECRET: webhook, RAZORPAY_TEST_AMOUNT_PAISE, RAZORPAY_TEST_USERS } = process.env;
  const amount = Number(RAZORPAY_TEST_AMOUNT_PAISE);
  const users = (RAZORPAY_TEST_USERS || "").split(",").map(value => value.trim()).filter(Boolean);
  if (RAZORPAY_TEST_ENABLED !== "true" || !["development","staging","test"].includes(APP_ENV) ||
      !/^rzp_test_[a-zA-Z0-9]+$/.test(key || "") || !secret || !webhook || webhook === secret ||
      !users.length || !Number.isSafeInteger(amount) || amount < 100 || amount > 1000000) return null;
  return { amount, key, secret, webhook, users };
}

export function signed(body, value, secret) {
  if (typeof value !== "string" || !/^[\da-f]{64}$/i.test(value)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(body).digest(), Buffer.from(value, "hex"));
}

export async function gateway(path, body) {
  const config = settings();
  if (!config) throw new ApiError(404, "Test checkout disabled");
  try {
    const response = await fetch("https://api.razorpay.com/v1/" + path, {
      method: body ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/json", Authorization: "Basic " +
        Buffer.from(config.key + ":" + config.secret).toString("base64") },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new Error();
    return await response.json();
  } catch { throw new ApiError(503, "Test gateway unavailable. Check payment status before retrying."); }
}

export const orderPattern = /^order_[A-Za-z0-9]{1,60}$/;
export const paymentPattern = /^pay_[A-Za-z0-9]{1,60}$/;
export function entitled(row, now = Date.now()) {
  return Boolean(row?.open && row.state === "captured" && row.expiresAt?.getTime() > now);
}

// The provider's current record wins over browser state and out-of-order webhook payloads.
export async function reconcile(order, paymentId, call = gateway) {
  if (!order?.orderId || !orderPattern.test(order.orderId) || !order.open) return order;
  let payment;
  if (paymentId || order.paymentId) {
    const id = paymentId || order.paymentId;
    if (!paymentPattern.test(id)) throw new ApiError(400, "Invalid payment");
    payment = await call("payments/" + id);
    if (payment.id !== id) throw new ApiError(409, "Payment mismatch");
  } else {
    const response = await call("orders/" + order.orderId + "/payments");
    payment = response.items?.find(item => ["captured","refunded"].includes(item.status)) || response.items?.[0];
  }
  const update = { checkedAt: new Date() };
  if (payment) {
    if (typeof payment.id !== "string" || payment.order_id !== order.orderId || payment.amount !== order.amount || payment.currency !== "INR" ||
      !paymentPattern.test(payment.id)) throw new ApiError(409, "Payment mismatch");
    if (payment.status === "refunded" || payment.amount_refunded > 0 || payment.refund_status) {
      Object.assign(update, { state: "refunded", paymentId: payment.id, open: false });
    } else if (payment.status === "captured" && payment.captured === true && Number.isSafeInteger(payment.created_at)) {
      const paidAt = payment.created_at * 1000;
      if (paidAt <= 0 || paidAt > Date.now() + 60000) throw new ApiError(409, "Invalid payment time");
      const expiresAt = order.expiresAt || new Date(paidAt + termDays * 86400000);
      const active = expiresAt > new Date();
      Object.assign(update, { state: active ? "captured" : "expired", paymentId: payment.id, expiresAt, open: active });
    } else if (payment.status === "failed") update.state = "failed";
  }
  // Prevent concurrent late failures from demoting a captured payment, or a stale capture undoing a refund.
  const filter = { _id: order._id, open: true };
  if (payment) filter.$or = [{ paymentId: { $exists: false } }, { paymentId: payment.id }];
  if (update.state === "captured" && !order.expiresAt) filter.state = { $ne: "captured" };
  if (update.state === "failed") filter.state = { $ne: "captured" };
  return await Payment.findOneAndUpdate(filter, { $set: update }, { returnDocument: "after" }) ||
    Payment.findById(order._id);
}

export async function reconcileDue() {
  if (!settings()) return;
  await Payment.updateMany({ open: true, state: "captured", expiresAt: { $lte: new Date() } },
    { $set: { open: false, state: "expired" } });
  const jobs = await Payment.find({ open: true, orderId: { $exists: true },
    $or: [{ checkedAt: null }, { checkedAt: { $lte: new Date(Date.now()-900000) } }] })
    .sort({ checkedAt: 1 }).limit(5);
  for (const order of jobs) {
    try { await reconcile(order); } catch { console.warn("Sandbox reconciliation pending"); }
  }
}
