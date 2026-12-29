// Private, throwaway UI demo. Only --youtube opts into the local discovery credential.
import express from "express";
import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { copyFile, mkdtemp, open, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { mock } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";

const dist = fileURLToPath(new URL("../../Frontend/Video%20Watching%20Platform/dist/", import.meta.url));
await readFile(join(dist, "index.html"));
for (const key of Object.keys(process.env)) {
  if (/^(MONGODB_|CLOUDINARY_|RAZORPAY_|YOUTUBE_|TRUST_PROXY_HOPS|LOG_REQUESTS)/i.test(key)) delete process.env[key];
}
if (process.argv.includes("--youtube")) {
  const key = dotenv.parse(await readFile(".env")).YOUTUBE_API_KEY?.trim();
  if (!key) throw Error("YOUTUBE_API_KEY missing from the local backend environment");
  process.env.YOUTUBE_API_KEY = key;
}
Object.assign(process.env, {
  NODE_ENV: "test", APP_ENV: "test", ACCESS_TOKEN_SECRET: randomUUID(),
  REFRESH_TOKEN_SECRET: randomUUID(), ACCESS_TOKEN_EXPIRES_IN: "15m", REFRESH_TOKEN_EXPIRES_IN: "1h",
});
const { v2: cloudinary } = await import("cloudinary");
const data = await mkdtemp(join(tmpdir(), "streamsphere-preview-"));
let db, server, closing;
async function close() {
  if (closing) return;
  closing = true;
  if (server?.listening) {
    const stopped = once(server, "close");
    server.close();
    server.closeAllConnections();
    await stopped;
  }
  await mongoose.disconnect();
  await db?.stop();
  await rm(data, { recursive: true, force: true });
}
try {
  const assets = new Map();
  mock.method(cloudinary.uploader, "upload", async (path, { public_id, resource_type }) => {
    const file = await open(path);
    const header = Buffer.alloc(12);
    try { await file.read(header); } finally { await file.close(); }
    const ext = resource_type === "video" ? (header[0] === 0x1a ? "webm" : "mp4")
      : header[0] === 0x89 ? "png" : header[0] === 0xff ? "jpg" : "webp";
    const name = randomUUID() + "." + ext;
    await copyFile(path, join(data, name));
    assets.set(public_id, name);
    return { public_id, secure_url: "/local-media/" + name };
  });
  mock.method(cloudinary.uploader, "destroy", async id => {
    const name = assets.get(id);
    if (name) await rm(join(data, name), { force: true });
    assets.delete(id);
    return { result: "ok" };
  });
  db = await MongoMemoryServer.create({ instance: { ip: "127.0.0.1", launchTimeout: 60000 } });
  await mongoose.connect(db.getUri("streamsphere_preview"));
  const site = express();
  site.disable("x-powered-by");
  site.use((req,res,next) => {
    if (req.headers.host !== "127.0.0.1:" + server.address().port) return res.sendStatus(403);
    res.set("X-Content-Type-Options", "nosniff");
    next();
  });
  site.use("/local-media", express.static(data, { fallthrough:false, index:false }));
  site.use(express.static(dist));
  site.get(/^(?!\/api(?:\/|$)|\/healthz$|\/assets\/).*/, (_req,res) => res.sendFile(join(dist,"index.html")));
  // Set the randomly assigned loopback origin before Express initializes CORS.
  let ready = false;
  site.use((_req,res,next) => ready ? next() : res.sendStatus(503));
  server = site.listen(0, "127.0.0.1");
  await once(server, "listening");
  process.env.CORS_ORIGIN = "http://127.0.0.1:" + server.address().port;
  const { app } = await import("../src/app.js");
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  site.use(app);
  ready = true;
  console.log("Disposable preview with local media only", process.env.CORS_ORIGIN);
  for (const signal of ["SIGTERM","SIGINT"]) process.once(signal, close);
} catch (err) {
  await close();
  console.error("Preview startup failed", err.name);
  process.exitCode = 1;
}
