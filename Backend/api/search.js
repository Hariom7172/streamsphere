import { youtubeService } from "../src/services/youtube.js";

// Keep title searches and their quota cooldown separate from the curated feed.
export function publicSearch(lookup = youtubeService(), now = Date.now) {
  const clients = new Map();
  return async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status, body) => {
      res.statusCode = status;
      res.end(JSON.stringify(body));
    };
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return send(405, { error: "GET required" });
    }
    if (req.headers["x-streamsphere"] !== "1" ||
        (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin")) {
      return send(403, { error: "Use the StreamSphere website." });
    }
    const params = new URLSearchParams(req.url.split("?").slice(1).join("?"));
    const query = params.get("q")?.trim();
    const id = params.get("id");
    if (params.size !== 1 || !(id ? /^[\w-]{11}$/.test(id) :
      query && query.length <= 100 && !/[\u0000-\u001f\u007f\ufffd]/.test(query))) {
      return send(400, { error: "Enter a title up to 100 characters or a valid video ID." });
    }
    const time = now();
    const ip = req.headers["x-vercel-forwarded-for"] || req.socket?.remoteAddress || "unknown";
    const key = (id ? "id:" : "q:") + ip;
    if (clients.size >= 4096) {
      for (const [k, value] of clients) if (value.until <= time) clients.delete(k);
    }
    let bucket = clients.get(key);
    if (!bucket || bucket.until <= time) {
      if (clients.size >= 4096) return send(429, { error: "Try again in a minute." });
      bucket = { count: 0, until: time + 60000 };
      clients.set(key, bucket);
    }
    if (++bucket.count > (id ? 60 : 12)) {
      res.setHeader("Retry-After", String(Math.ceil((bucket.until - time) / 1000)));
      return send(429, { error: "Try again in a minute." });
    }
    try {
      const result = await lookup(id ? { id } : { query: query.replace(/\s+/g, " ") });
      if (!result.unavailable) return send(200, { items: result.items });
    } catch { /* Never forward a provider error or credentials. */ }
    return send(503, { error: "YouTube search is temporarily unavailable." });
  };
}

export default publicSearch();
