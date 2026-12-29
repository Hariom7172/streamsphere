import { Router } from "express";
import { verifyJWT, requireAdmin } from "../middlewares/auth.middleware.js";
import { credentialsLimit, rateLimit } from "../middlewares/security.middleware.js";
import { appeal, report, reports, review } from "../controllers/moderation.controller.js";

const router = Router();
router.post("/reports", verifyJWT, rateLimit(12), report);
router.get("/reports", verifyJWT, reports);
router.post("/reports/:id/appeal", verifyJWT, appeal);
router.post("/appeals/suspension", credentialsLimit, appeal);
router.get("/admin/reports", verifyJWT, requireAdmin, reports);
router.patch("/admin/reports/:id", verifyJWT, requireAdmin, review);
export default router;
