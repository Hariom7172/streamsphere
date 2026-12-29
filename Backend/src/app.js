import { paymentRoutes } from "./routes/payment.routes.js";
import discoveryRoutes from "./routes/discovery.routes.js";
import moderationRoutes from "./routes/moderation.routes.js";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.js";

import mongoose from "mongoose";
import communityRoutes from "./routes/community.routes.js";
import userRoutes from "./routes/user.routes.js";
import videoRoutes from "./routes/video.routes.js";

import { protect, previewAccess, writesLimit } from "./middlewares/security.middleware.js";

const app = express();
if (process.env.TRUST_PROXY_HOPS) app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
app.use(previewAccess, protect);
app.disable("x-powered-by");
app.get("/healthz", (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ready });
});
app.use((req, res, next) => ["GET", "HEAD", "OPTIONS"].includes(req.method) ? next() : writesLimit(req, res, next));
app.use(cors((req, done) => done(null, {
    origin: req.previewOrigin || process.env.CORS_ORIGIN,
    credentials: true,
})));

app.use(cookieParser());
app.use("/api/v1/payments", paymentRoutes());
app.use(express.json({limit: '16kb'}));
app.use(express.urlencoded({ extended: true, limit: '16kb' }));


app.use("/api/v1/users", userRoutes);
app.use("/api/v1/videos", videoRoutes);

app.use("/api/v1", communityRoutes, moderationRoutes, discoveryRoutes);

// Must stay AFTER all routes
app.use(notFoundHandler);
app.use(errorHandler);

export { app };
