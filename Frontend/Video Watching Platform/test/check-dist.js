import { checkTiming } from "./catalog-timing.js";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { argv } from "node:process";

const root = argv[2] || "dist";
const html = await readFile(join(root, "index.html"), "utf8");
const files = await readdir(join(root, "assets"));
const references = Array.from(html.matchAll(/(?:href|src)="\/([^"]+)"/g), match => match[1]);
assert(references.some(file => file.startsWith("assets/") && file.endsWith(".js")));
assert(references.some(file => file.endsWith(".css")));
for (const file of references) assert((await readFile(join(root, file))).length);
const poster = html.match(/property="og:image" content="([^"]+)"/)?.[1];
assert(poster, "Social preview image required");
const imagePath = new URL(poster, "https://preview.invalid").pathname;
assert(/^\/assets\/spiral-[\w-]+\.jpg$/.test(imagePath) && files.includes(imagePath.slice(8)), "Social preview image missing from build");
assert.equal(files.filter(file => file.endsWith(".webm")).length, 12);
for (const file of files.filter(file => file.endsWith(".webm"))) {
  checkTiming(await readFile(join(root, "assets", file)), file);
}
console.log("Verified timing for all 12 original clips");
const scripts = files.filter(file => file.endsWith(".js"));
assert(scripts.length > 1, "Expected multiple route chunks");
const content = await Promise.all(scripts.map(file => readFile(join(root, "assets", file), "utf8")));
const all = [html, ...content, await readFile(join(root, "theme.js"), "utf8")].join("\n");
assert(all.includes("/api/v1"));
assert(!/mongodb(?:\+srv)?:\/\/|CLOUDINARY_API_SECRET|ACCESS_TOKEN_SECRET|REFRESH_TOKEN_SECRET|STAGING_PROXY_SECRET|STRIPE_SANDBOX_KEY|RAZORPAY_KEY_SECRET|RAZORPAY_WEBHOOK_SECRET|YOUTUBE_API_KEY|AIza[\w-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----|https?:\/\/(?:localhost|127\.0\.0\.1):\d+\/api/.test(all),
  "Unexpected configuration markers. Review locally without printing matched content.");
console.log("Verified", references.length, "HTML references and", scripts.length, "script chunks using the local API prefix");
