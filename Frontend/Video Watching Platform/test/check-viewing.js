import assert from "node:assert/strict";
import { readFile, readdir, writeFile, mkdir, copyFile } from "node:fs/promises";
import { checkTiming } from "./catalog-timing.js";
import { lessons } from "../src/services/lessons.js";

const root = new URL("../dist-viewing/release/public/", import.meta.url);
const entries = await readdir(root);
assert.deepEqual(entries.sort(), ["assets", "index.html"]);
const assets = await readdir(new URL("assets/", root));
const files = assets.map(name => "assets/" + name);
assert.equal(assets.filter(name => name.endsWith(".webm")).length, 12);
assert.equal(assets.filter(name => name.endsWith(".jpg")).length, 12);
for (const lesson of lessons) {
  const name = lesson._id.slice("original-".length);
  for (const extension of ["webm", "jpg"]) {
    const path = assets.find(file => file.startsWith(name + "-") && file.endsWith("." + extension));
    assert(path, "Missing " + name + "." + extension);
    const bytes = await readFile(new URL("assets/" + path, root));
    assert(bytes.equals(await readFile(new URL("../catalog/" + name + "." + extension, import.meta.url))));
    if (extension === "webm") checkTiming(bytes, name);
  }
}
const html = await readFile(new URL("index.html", root), "utf8");
for (const [, path] of html.matchAll(/(?:href|src)="\/(assets\/[^"]+)"/g)) assert(files.includes(path));
for (const path of files) {
  assert(/^assets\/[\w.-]+\.(js|css|webm|jpg|svg)$/.test(path));
  if (!/\.(?:js|css|svg)$/.test(path)) continue;
  const content = await readFile(new URL(path, root), "utf8");
  assert(!/\/api\/v1|STAGING_PROXY_SECRET|ACCESS_TOKEN_SECRET|REFRESH_TOKEN_SECRET|YOUTUBE_API_KEY|AIza[\w-]{35}|mongodb(?:\+srv)?:\/\/|razorpay|cloudinary|onrender\.com|BEGIN .*PRIVATE KEY|localhost:\d+|127\.0\.0\.1:\d+|\/users\/login/i.test(content + html),
    "Unexpected server or account marker in the public bundle");
}
const headers = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https://i.ytimg.com; media-src 'self'; connect-src 'self'; object-src 'none'; frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};
const config = {
  framework: null,
  outputDirectory: "public",
  installCommand: "npm ci --ignore-scripts --no-audit --no-fund",
  buildCommand: "",
  headers: [{ source: "/(.*)", headers: Object.entries(headers).map(([key, value]) => ({ key, value })) },
    { source: "/assets/(.*)", headers: [{key:"Cache-Control", value:"public, max-age=31536000, immutable"}] }],
  rewrites: [...lessons.map(item => "watch/" + item._id), "youtube/:id([A-Za-z0-9_-]{11})", "about","privacy","terms","copyright","contact",
    "motion-lab", "login", "register", "history", "watch-later", "channel", "explore", "studio",
    "plans", "subscriptions", "liked-videos", "playlists", "channel/:username([a-z0-9][a-z0-9_.-]{2,31})"]
    .map(path => ({ source: "/" + path, destination: "/index.html" })),
};
await writeFile(new URL("../vercel.json", root), JSON.stringify(config, null, 2));
// Only public discovery, search and the isolated private library belong here.
const backend = new URL("../../../Backend/", import.meta.url);
for (const path of ["api/discover.js", "api/search.js", "src/services/youtube.js", "src/utils/field.js", "src/utils/ApiError.js"]) {
  const output = new URL("../" + path, root);
  await mkdir(new URL("./", output), { recursive: true });
  await copyFile(new URL(path, backend), output);
}
for (const path of ["package.json", "package-lock.json", "api/library.js", "library.js", "channel.js", "media.js", "plans.js"]) {
  await copyFile(new URL("viewer/" + path, backend), new URL("../" + path, root));
}
console.log("Public viewing bundle checked. Twelve original pairs, frame timing, static assets and route allowlist verified.");
