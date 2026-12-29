import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./db/index.js";
import { app } from "./app.js";

import { validateConfig } from "./utils/config.js";
import { reconcileDue } from "./services/razorpay.js";
import { drainCleanup } from "./utils/cleanupQueue.js";

const invalid = validateConfig(process.env);
if (invalid.length) {
  console.error("Missing or invalid settings", invalid.join(", "));
  process.exit(1);
}

try {
  await connectDB();
  let active;
  const timer = setInterval(() => {
    active ??= Promise.all([drainCleanup(), reconcileDue()]).catch(() => console.warn("Cleanup worker unavailable")).finally(() => { active = null; });
  }, 60000);
  timer.unref();
  const server = app.listen(Number(process.env.PORT || 8000), () => console.log("StreamSphere API ready"));
  server.on("error", () => {
    console.error("HTTP server failed");
    process.exit(1);
  });
  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.once(signal, () => {
      clearInterval(timer);
      server.close(async () => { await active; await mongoose.disconnect(); });
      setTimeout(() => process.exit(1), 30000).unref();
    });
  }
} catch {
  console.error("Database connection failed");
  process.exit(1);
}
