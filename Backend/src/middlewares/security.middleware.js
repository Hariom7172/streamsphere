import { randomUUID } from "node:crypto";
import { ApiError } from "../utils/ApiError.js";

// Single-process budget. A multi-instance deployment must also enforce it at ingress.
export function rateLimit(limit, windowMs = 60000) {
  const clients = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    if (clients.size >= 10000) {
      for (const [ip, row] of clients) if (row.until <= now) clients.delete(ip);
      if (clients.size >= 10000 && !clients.has(key)) return next(new ApiError(429, "Service busy"));
    }
    let row = clients.get(key);
    if (!row || row.until <= now) {
      row = { until: now + windowMs, hits: 0 };
      clients.set(key, row);
    }
    if (++row.hits > limit) {
      res.set("Retry-After", String(Math.ceil((row.until - now) / 1000)));
      return next(new ApiError(429, "Too many requests. Please wait and retry."));
    }
    next();
  };
}

export function protect(req, res, next) {
  req.id = randomUUID();
  res.set({
    "X-Request-Id": req.id, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  if (process.env.NODE_ENV === "production") res.set("Strict-Transport-Security", "max-age=31536000");
  if (process.env.LOG_REQUESTS === "true") {
    const start = Date.now();
    res.once("finish", () => console.info(JSON.stringify({
      id: req.id, method: req.method, route: req.route?.path || "unmatched",
      status: res.statusCode, ms: Date.now() - start,
    })));
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("Origin");
    if (origin && origin !== process.env.CORS_ORIGIN) return next(new ApiError(403, "Origin denied"));
    if ((origin || req.get("Cookie") || req.get("Sec-Fetch-Site")) && req.get("X-StreamSphere") !== "1") {
      return next(new ApiError(403, "Missing request verification header"));
    }
  }
  next();
}

export const credentialsLimit = rateLimit(15);
export const uploadLimit = rateLimit(12);
export const refreshLimit = rateLimit(60);
export const writesLimit = rateLimit(120);
