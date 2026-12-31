import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { rateLimit } from "../middlewares/security.middleware.js";
import { paymentHandlers } from "../controllers/payment.controller.js";

export function paymentRoutes(call) {
  const router = express.Router();
  const handlers = paymentHandlers(call);
  router.post("/webhook", express.raw({ type:"application/json",limit:"128kb" }), handlers.webhook);
  router.use(verifyJWT, rateLimit(30), express.json({limit:"4kb"}));
  router.get("/status",handlers.status);
  router.get("/export",handlers.exportStats);
  router.post("/checkout",handlers.checkout);
  router.post("/verify",handlers.verify);
  router.post("/cancel",handlers.cancel);
  router.post("/reconcile",handlers.refresh);
  return router;
}
