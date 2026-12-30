import { discoverYoutube } from "../src/services/youtube.js";

// Fixed catalog only. A visitor cannot supply provider queries, IDs or page tokens.
const topics = ["Music", "Action", "Entertainment", "Sports", "Gaming", "Education",
  "Technology", "Comedy", "News", "Movies", "Travel", "How-to", "Cars", "Animals",
  "People", "Podcasts", "General"];
const lifetime = 6 * 60 * 60;

export function publicFeed(load = discoverYoutube, now = Date.now) {
  let current, pending, retryAt = 0;
  async function refresh() {
    const pages = [];
    for (let i = 0; i < topics.length; i += 6) {
      const batch = await Promise.all(topics.slice(i, i + 6).map(category => load({ category })));
      pages.push(...batch);
    }
    const unique = new Map();
    for (let i = 0; i < 12; i++) {
      for (const [index, page] of pages.entries()) {
        const item = page.items[i];
        if (item && !unique.has(item._id)) unique.set(item._id, { ...item, category: topics[index] });
      }
    }
    if (!unique.size || (current && unique.size < current.items.length / 2)) throw new Error("Incomplete feed");
    current = { items: [...unique.values()], timestamp: now() };
  }
  return async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    function send(status, data) {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    }
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return send(405, { error: "GET required" });
    }
    if (req.url !== "/api/discover") return send(400, { error: "Unexpected parameters" });
    if ((!current || now() - current.timestamp >= lifetime * 1000) && now() >= retryAt) {
      pending ??= refresh().catch(() => { retryAt = now() + 300000; }).finally(() => { pending = null; });
      await pending;
    }
    if (!current || now() - current.timestamp >= 86400000) {
      res.setHeader("Retry-After", "300");
      return send(503, { error: "YouTube is temporarily unavailable" });
    }
    res.setHeader("Cache-Control", "public, max-age=120");
    res.setHeader("Vercel-CDN-Cache-Control", "s-maxage=" + lifetime + ", stale-while-revalidate=3600");
    send(200, current);
  };
}

export default publicFeed();
