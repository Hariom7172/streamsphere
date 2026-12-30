import { createHash } from "node:crypto";
import { Payment, PaymentEvent } from "../models/payment.model.js";
import { planById, plans } from "../../viewer/plans.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { pagination } from "../utils/validation.js";
import { entitled, gateway, settings, signed, orderPattern, paymentPattern, reconcile } from "../services/razorpay.js";

const send = (res, data) => res.json(new ApiResponse(200, data));
const tester = req => {
  const config = settings();
  if (!config?.users.includes(String(req.user._id))) throw new ApiError(404, "Test checkout disabled");
  return config;
};
const owned = async req => {
  tester(req);
  const orderId = req.body?.orderId;
  if (!orderPattern.test(orderId) || typeof orderId !== "string") throw new ApiError(400, "Invalid order");
  const order = await Payment.findOne({ orderId, user: req.user._id });
  if (!order) throw new ApiError(404, "Order unavailable");
  return order;
};
function summary(order) {
  return { orderId: order.orderId, planId: order.planId, amount: order.amount, currency: order.currency, state: order.state,
    expiresAt: order.expiresAt, entitled: entitled(order), createdAt: order.createdAt };
}

export function paymentHandlers(call = gateway) {
  return {
    status: async (req,res) => {
      const config = settings();
      if (!config?.users.includes(String(req.user._id))) return send(res, { enabled: false });
      const { page, limit, skip } = pagination(req.query);
      const user = req.user._id;
      const rows = await Payment.find({ user }).sort({ createdAt: -1 }).skip(skip).limit(limit+1);
      const active = await Payment.findOne({ user, open: true });
      send(res, { enabled:true, amount:config.amount, entitled:entitled(active), page, hasNextPage:rows.length>limit,
        plans: plans.filter(p => p.amount).map(({id,name,amount}) => ({id,name,amount})),
        openOrder: active ? summary(active) : null, items:rows.slice(0,limit).map(summary) });
    },
    checkout: async (req,res) => {
      const config = tester(req);
      const planId = req.body?.planId;
      const plan = planById(planId);
      if (planId !== undefined && !plan?.amount) throw new ApiError(400, "Invalid test plan");
      const user = req.user._id;
      await Payment.updateOne({ user, open:true, state:"captured", expiresAt: { $lte:new Date() } },
        { $set:{ open:false, state:"expired" } });
      let order = await Payment.findOne({ user, open:true });
      if (order) {
        if (order.planId !== planId) throw new ApiError(409, "Finish the existing test order before switching plans.");
        if (!order.orderId) throw new ApiError(409, "Order awaiting reconciliation. Do not pay again.");
        order = await reconcile(order, undefined, call);
        if (entitled(order) || !order.open) throw new ApiError(409, "Payment status changed. Refresh before continuing.");
      } else {
        // Reserve a unique slot before I/O. An ambiguous provider timeout must not create a second order.
        order = await Payment.create({ user, planId, amount:plan?.amount ?? config.amount });
        const result = await call("orders",{ currency:"INR", amount:order.amount, receipt:String(order._id) });
        if (!orderPattern.test(result.id) || result.currency !== "INR" || result.amount !== order.amount) {
          throw new ApiError(503, "Order verification failed");
        }
        order.orderId = result.id;
        order.state = "pending";
        await order.save();
      }
      send(res, { ...summary(order), key:config.key });
    },
    verify: async (req,res) => {
      const order = await owned(req);
      const { paymentId, signature } = req.body;
      if (typeof paymentId !== "string" || !paymentPattern.test(paymentId) ||
          !signed(order.orderId + "|" + paymentId, signature, settings().secret)) throw new ApiError(400,"Invalid verification");
      send(res,summary(await reconcile(order,paymentId,call)));
    },
    cancel: async (req,res) => {
      const order = await owned(req);
      const updated = await Payment.findOneAndUpdate({ _id:order._id, state:"pending", open:true },
        { $set:{ state:"cancelled" } }, { returnDocument:"after" });
      send(res,summary(updated || order));
    },
    refresh: async (req,res) => send(res,summary(await reconcile(await owned(req),undefined,call))),
    webhook: async (req,res) => {
      const config = settings();
      if (!config) throw new ApiError(404, "Test checkout disabled");
      if (!Buffer.isBuffer(req.body) || !signed(req.body,req.get("X-Razorpay-Signature"),config.webhook)) {
        throw new ApiError(400,"Invalid notification");
      }
      const externalId=req.get("x-razorpay-event-id");
      if (!/^[A-Za-z0-9_-]{1,150}$/.test(externalId || "")) throw new ApiError(400,"Invalid event ID");
      let event;
      try { event=JSON.parse(req.body.toString("utf8")); } catch { throw new ApiError(400,"Invalid notification"); }
      const digest=createHash("sha256").update(req.body).digest("hex");
      const row=await PaymentEvent.findOneAndUpdate({externalId},
        { $setOnInsert:{ digest, kind:event.event, done:false } },{upsert:true, returnDocument:"after"});
      if (row.digest !== digest) throw new ApiError(409,"Notification conflict");
      if (row.done) return send(res,{ duplicate:true });
      let payment = event.payload?.payment?.entity;
      if (!payment && paymentPattern.test(event.payload?.refund?.entity?.payment_id)) {
        payment=await call("payments/"+event.payload.refund.entity.payment_id);
      }
      if (payment && orderPattern.test(payment.order_id) && paymentPattern.test(payment.id)) {
        const order=await Payment.findOne({ orderId:payment.order_id });
        if (order) await reconcile(order,payment.id,call);
      }
      await PaymentEvent.updateOne({_id:row._id},{ $set:{done:true} });
      send(res,{ received:true });
    },
  };
}
