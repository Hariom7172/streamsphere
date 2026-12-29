import { Router } from "express";
import { rateLimit } from "../middlewares/security.middleware.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { discoverYoutube } from "../services/youtube.js";

const router = Router();
router.get("/discovery/youtube", rateLimit(40), async (req, res) => {
  res.json(new ApiResponse(200, await discoverYoutube(req.query)));
});
export default router;
