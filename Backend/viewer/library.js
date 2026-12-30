import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { plans, planById, planFor, previewDays } from "./plans.js";

const derive = promisify(scrypt);
const hash = value => createHash("sha256").update(value).digest("hex");
const random = () => randomBytes(32).toString("hex");
const cookieName = "__Host-ss-viewer";
const ttl = 7 * 86400;
const guest = { user: null, history: [], later: [] };
const usernamePattern = /^[a-z0-9][a-z0-9_.-]{2,31}$/;
const videoPattern = /^(?:yt:[\w-]{11}|original-[a-z]{2,30})$/;
const maxCoverBody = 1250000;
const member = (value, plan, includeChannel = true) => ({
  user: { username: value.username, ...(includeChannel && value.channel ? { channel: value.channel } : {}) },
  ...(plan.amount && { preview: { id: plan.id, endsAt: value.preview.endsAt } }),
  history: value.history, later: value.later,
  ...(value.liked && { liked: value.liked }), ...(value.subscriptions && { subscriptions: value.subscriptions }),
  ...(value.playlists && { playlists: value.playlists }),
});
const passwordHash = (password, salt) => derive(password, salt, 64, {
  N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024,
});

// Only opaque random session IDs go in the cookie. The private record holds their digests.
function sessionCookie(value) {
  return cookieName + "=" + value + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + (value ? ttl : 0);
}

export function libraryHandler(store, origin, now = Date.now) {
  const attempts = new Map();
  function limited(key, maximum) {
    const time = now();
    if (attempts.size >= 5000) {
      for (const [id, item] of attempts) if (item.until <= time) attempts.delete(id);
      if (attempts.size >= 5000) return true;
    }
    const row = attempts.get(key);
    if (!row || row.until <= time) {
      attempts.set(key, { count: 1, until: time + 60000 });
      return false;
    }
    return ++row.count > maximum;
  }

  return async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status, data) => {
      res.statusCode = status;
      res.end(JSON.stringify(typeof data === "string" ? { error: data } : data));
    };
    const expired = () => {
      res.setHeader("Set-Cookie", sessionCookie(""));
      return req.method === "GET" ? send(200, guest) : send(401, "Please log in again.");
    };
    try {
      const channelQuery = req.method === "GET" && /^\/api\/library\?channel=([a-z0-9][a-z0-9_.-]{2,31})$/.exec(req.url);
      const catalog = req.method === "GET" && req.url === "/api/library?plans=1";
      if (req.url !== "/api/library" && !channelQuery && !catalog) return send(400, "Unexpected parameters.");
      if (!["POST","GET"].includes(req.method)) return send(405, "Unsupported method.");
      const headers = req.headers;
      if (headers["x-streamsphere"] !== "1" || (headers.origin && headers.origin !== origin) ||
          (headers["sec-fetch-site"] && headers["sec-fetch-site"] !== "same-origin")) {
        return send(403, "Use the StreamSphere website.");
      }
      if (catalog) return send(200, { plans, previewDays, currency: "INR" });
      const client = headers["x-vercel-forwarded-for"] || req.socket?.remoteAddress || "unknown";
      if (channelQuery) {
        if (limited("public:" + client, 60)) return send(429, "Please wait a minute.");
        const username = channelQuery[1];
        const row = await store.read("viewers/" + hash(username) + ".json");
        const channel = row?.value.channel;
        if (!channel?.published || row.value.channelBlocked) return send(404, "Channel unavailable.");
        // Strict public projection. Never expose any account, session or library fields.
        return send(200, { username, name: channel.name, coverImage: channel.coverImage,
          ...(channel.avatar && { avatar: channel.avatar }) });
      }
      let data = {};
      if (req.method === "POST") {
        if (headers.origin !== origin || headers["content-type"]?.split(";")[0] !== "application/json") {
          return send(403, "Invalid request origin or format.");
        }
        if (Number(headers["content-length"]) > maxCoverBody) return send(413, "Cover too large.");
        try { data = req.body; } catch { return send(400, "Invalid request."); }
        if (!data || typeof data.action !== "string") return send(400, "Invalid request.");
        const max = ["register", "channel"].includes(data.action) ? maxCoverBody : 2048;
        if (Buffer.byteLength(JSON.stringify(data)) > max) return send(413, "Request too large.");
      }
      const { action, password, id } = data;
      const auth = action === "login" || action === "register";
      if (auth) {
        const username = typeof data.username === "string" ? data.username.trim().toLowerCase() : "";
        if (!usernamePattern.test(username)) return send(400, "Use 3–32 letters, numbers, dots, underscores or hyphens. Start with a letter or number.");
        if (typeof password !== "string" || password.trim().length < 12 || password.length > 128) {
          return send(400, "Choose a password with 12–128 characters.");
        }
        if (limited("ip:" + client, 15) || limited("name:" + username, 8)) {
          res.setHeader("Retry-After", "60");
          return send(429, "Too many attempts. Wait a minute and try again.");
        }
        const account = hash(username);
        const key = "viewers/" + account + ".json";
        const entry = await store.read(key);
        if (action === "register") {
          if (entry) return send(409, "Username unavailable. Choose another or log in.");
          const accountData = { username, sessions: [], history: [], later: [] };
          if (data.channelName || data.coverImage !== undefined || data.avatar !== undefined) {
            const { prepareChannel } = await import("./channel.js");
            const channel = await prepareChannel(data, username);
            if (channel.error) return send(400, channel.error);
            accountData.channel = channel;
          }
          const salt = random();
          const secret = (await passwordHash(password, salt)).toString("hex");
          if (!await store.write(key, { ...accountData, salt, secret }, undefined, data)) {
            return send(409, "Username unavailable. Choose another or log in.");
          }
          return send(201, { registered: true });
        }
        const candidate = await passwordHash(password, entry?.value.salt || random());
        if (!entry || !timingSafeEqual(candidate, Buffer.from(entry.value.secret, "hex"))) {
          return send(401, "Incorrect username or password.");
        }
        const token = random();
        const { value, version } = entry;
        value.sessions = [{ digest: hash(token), expires: now() + ttl * 1000 },
          ...value.sessions.filter(item => item.expires > now())].slice(0, 5);
        if (!await store.write(key, value, version)) return send(409, "Please retry login.");
        res.setHeader("Set-Cookie", sessionCookie(account + "." + token));
        return send(200, member(value, planFor(value, now())));
      }
      const raw = headers.cookie?.split(/;\s*/).find(item => item.startsWith(cookieName + "="));
      if (!raw) return req.method === "GET" ? send(200, guest) : send(401, "Please log in.");
      const cookie = /^([a-f0-9]{64})\.([a-f0-9]{64})$/.exec(raw.slice(cookieName.length + 1));
      if (!cookie) return expired();
      const key = "viewers/" + cookie[1] + ".json", digest = hash(cookie[2]);
      if (limited("session:" + cookie[1], 120)) return send(429, "Please wait a minute.");
      let nextChannel;
      for (let i = 0; i < 3; i++) {
        const entry = await store.read(key);
        const value = entry?.value;
        if (!value?.sessions.some(item => item.digest === digest && item.expires > now())) return expired();
        const currentPlan = planFor(value, now());
        const profile = () => member(value, planFor(value, now()), !action || action === "channel");
        if (!action) return send(200, profile());
        if (data.account !== value.username) return send(409, "Your account changed. Reload this page.");
        if (action === "preview-plan") {
          const selected = planById(id);
          if (!selected) return send(400, "Unknown membership plan.");
          if (selected === currentPlan) return send(200, profile());
          if (selected.amount) {
            // Switching tiers keeps the same expiry. No billing or automatic renewal.
            value.preview = { id, endsAt: currentPlan.amount ? value.preview.endsAt : now() + previewDays * 86400000 };
          } else delete value.preview;
        } else if (action === "channel") {
          if (value.channelBlocked) return send(403, "Channel editing is unavailable.");
          if ((data.version ?? null) !== (value.channel?.version ?? null)) {
            return send(409, "Channel changed on another device. Reload before editing.");
          }
          if (!nextChannel) {
            if (limited("channel:" + cookie[1], 10)) return send(429, "Please wait a minute before updating again.");
            const { prepareChannel } = await import("./channel.js");
            nextChannel = await prepareChannel(data, value.username, value.channel);
            if (nextChannel.error) return send(400, nextChannel.error);
          }
          value.channel = nextChannel;
        } else if (["subscribe","unsubscribe"].includes(action)) {
          if (typeof id !== "string" || !(usernamePattern.test(id) || /^yt:UC[\w-]{22}$/.test(id) || id === "ss:motion") || id === value.username) {
            return send(400, "Invalid channel.");
          }
          value.subscriptions ||= [];
          if (action === "unsubscribe") value.subscriptions = value.subscriptions.filter(item => item !== id);
          else if (!value.subscriptions.includes(id)) {
            if (value.subscriptions.length >= 100) return send(400, "Unsubscribe from a channel first.");
            if (!id.includes(":")) {
              const other = (await store.read("viewers/" + hash(id) + ".json"))?.value;
              if (!other?.channel?.published || other.channelBlocked) return send(404, "Channel unavailable.");
            }
            value.subscriptions.unshift(id);
          }
        } else if (["create-list","delete-list","add-item","remove-item"].includes(action)) {
          value.playlists ||= [];
          const name = typeof data.list === "string" ? data.list.trim() : "";
          if (!name || name.length > 48 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name)) return send(400, "Choose a playlist name up to 48 characters.");
          const list = value.playlists.find(item => item.name === name);
          if (action === "create-list") {
            if (list) return send(409, "Playlist already exists.");
            if (value.playlists.length >= currentPlan.playlists) return send(400, "Playlist limit reached. Remove a playlist or compare plans.");
            value.playlists.push({name, videos: []});
          } else if (!list) return send(404, "Playlist unavailable. Reload this page.");
          else if (action === "delete-list") value.playlists = value.playlists.filter(item => item !== list);
          else if (typeof id !== "string" || !videoPattern.test(id)) return send(400, "Invalid video.");
          else if (action === "remove-item") list.videos = list.videos.filter(item => item !== id);
          else if (!list.videos.includes(id)) {
            if (list.videos.length >= 100) return send(400, "This playlist is full.");
            list.videos.push(id);
          }
        } else if (action === "logout") value.sessions = value.sessions.filter(item => item.digest !== digest);
        else if (action === "clear-history") value.history = [];
        else {
          if (typeof id !== "string" || !videoPattern.test(id)) return send(400, "Invalid video.");
          if (action === "like" || action === "unlike") {
            value.liked ||= [];
            if (action === "unlike") value.liked = value.liked.filter(v => v !== id);
            else if (!value.liked.includes(id)) {
              if (value.liked.length >= currentPlan.liked) return send(400, "Liked Videos is full. Remove a like or compare plans.");
              value.liked.unshift(id);
            }
          } else if (action === "played") {
            if (value.history[0] === id) return send(200, profile());
            value.history = [id, ...value.history.filter(v => v !== id)].slice(0, 100);
          } else if (action === "save") {
            if (value.later.includes(id)) return send(200, profile());
            if (value.later.length >= currentPlan.later) return send(400, "Watch Later is full. Remove a video or compare plans.");
            value.later.unshift(id);
          } else if (action === "remove") value.later = value.later.filter(v => v !== id);
          else return send(400, "Invalid action.");
        }
        if (!await store.write(key, value, entry.version, action === "channel" ? data : undefined)) continue;
        if (action !== "logout") return send(200, profile());
        res.setHeader("Set-Cookie", sessionCookie(""));
        return send(200, guest);
      }
      return send(409, "Library changed. Please retry.");
    } catch {
      return send(503, "Accounts are temporarily unavailable. Please retry.");
    }
  };
}
