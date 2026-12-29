export const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=", "base64");
export const mp4 = Buffer.from("000000186674797069736F6D0000020069736F6D69736F32", "hex");
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import express from "express";

export async function fixture(t, bundle) {
  // Never load application dotenv or the server entry point.
  Object.assign(process.env, {
    NODE_ENV: "test", ACCESS_TOKEN_SECRET: randomUUID(), REFRESH_TOKEN_SECRET: randomUUID(),
    ACCESS_TOKEN_EXPIRES_IN: "10m", REFRESH_TOKEN_EXPIRES_IN: "1h",
    CORS_ORIGIN: "http://localhost:5173",
  });
  const db = await MongoMemoryServer.create({ instance: { ip: "127.0.0.1", launchTimeout: 60000 } });
  t.after(async () => { await mongoose.disconnect(); await db.stop(); });
  const { app } = await import("../src/app.js");
  await mongoose.connect(db.getUri("streamsphere_test"));
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));

  const paths = [], removed = [];
  const media = { paths, removed };
  t.mock.method(cloudinary.uploader, "upload", async (path, { resource_type, public_id }) => {
    paths.push(path);
    if (media.fail === resource_type) throw new Error("Simulated provider failure");
    return { public_id, duration: 12, secure_url: "/mock/" + resource_type + (bundle && resource_type === "image" ? "?v=" + paths.length : "") };
  });
  t.mock.method(cloudinary.uploader, "destroy", async id => {
    if (media.destroyFail) throw new Error("Simulated deletion failure");
    removed.push(id);
    return { result: "ok" };
  });
  const host = express();
  if (bundle) {
    host.get("/mock/image", (_req, res) => res.type("svg").send('<svg xmlns="http://www.w3.org/2000/svg"/>'));
    host.get(/^(?!\/api\/|\/healthz$).*/, (req, res) => {
      const found = bundle.find(item => "/" + item.fileName === req.path);
      if (!found && (req.path.startsWith("/assets/") || /\.(js|css|svg)$/.test(req.path))) return res.sendStatus(404);
      const asset = found || bundle.find(item => item.fileName === "index.html");
      res.type(asset.fileName.split(".").pop()).send(asset.code || asset.source);
    });
  }
  host.use(app);
  const server = host.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  process.env.CORS_ORIGIN = origin;

  async function request(method, path, status, body, cookie = "", extra = {}) {
    const json = body && !(body instanceof FormData);
    const headers = { cookie, "X-StreamSphere": "1", ...extra };
    if (json) headers["Content-Type"] = "application/json";
    const res = await fetch(origin + "/api/v1/" + path, {
      method, headers, body: json ? JSON.stringify(body) : body,
    });
    const result = await res.json();
    if (status) assert.equal(res.status, status, method + " " + path + " " + result.message);
    assert.equal(result.success, res.ok);
    const cookies = res.headers.getSetCookie();
    return { status: res.status, data: result.data, cookies,
      cookie: cookies.map(c => c.split(";")[0]).join("; ") };
  }
  return { origin, media, request };
}
