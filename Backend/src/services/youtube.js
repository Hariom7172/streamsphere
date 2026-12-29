import { ApiError } from "../utils/ApiError.js";
import { field } from "../utils/validation.js";

const categories = new Map([["Gaming","20"], ["Music","10"], ["Education","27"], ["Technology","28"]]);
const supported = new Set(["All", ...categories.keys(), "General", "Live", "Podcasts"]);
const idPattern = /^[\w-]{11}$/;
const ttl = 600000;

function available(row) {
  const region = row.contentDetails?.regionRestriction;
  const image = row.snippet?.thumbnails?.medium?.url || row.snippet?.thumbnails?.default?.url;
  return idPattern.test(row.id) && row.status?.privacyStatus === "public" && row.status.embeddable === true &&
    row.status.uploadStatus === "processed" && row.snippet?.title && /^https:\/\/i\.ytimg\.com\//.test(image) &&
    row.contentDetails?.contentRating?.ytRating !== "ytAgeRestricted" &&
    !region?.blocked?.includes("IN") && (!region?.allowed || region.allowed.includes("IN"));
}

function card(row) {
  const { title, channelTitle, thumbnails } = row.snippet;
  return { _id: row.id, title, source: "youtube", thumbnail: (thumbnails.medium || thumbnails.default).url, channelTitle };
}

export function youtubeService(transport = fetch, clock = Date.now) {
  const cache = new Map(), pending = new Map();
  let cooldown = 0, searches = [];
  async function list(resource, fields) {
    const url = new URL("https://www.googleapis.com/youtube/v3/" + resource);
    url.search = new URLSearchParams(fields);
    const result = await transport(url, {
      headers: { "x-goog-api-key": process.env.YOUTUBE_API_KEY }, redirect: "error", signal: AbortSignal.timeout(6000),
    });
    if (result.status === 403 || result.status === 429) cooldown = clock() + 300000;
    if (!result.ok) throw new Error("Provider unavailable");
    return result.json();
  }
  async function discover({ query, category, language, token, id }) {
    const details = { part: "snippet,status,contentDetails" };
    const paging = { maxResults: 18, ...(token ? { pageToken: token } : {}) };
    const filter = categories.has(category) ? { videoCategoryId: categories.get(category) } : {};
    let data, next;
    if (id) data = await list("videos", { ...details, id });
    else if (query || language || ["Live","Podcasts"].includes(category)) {
      // Keep a local rolling search budget in addition to upstream project quotas.
      searches = searches.filter(time => time > clock() - 86400000);
      if (searches.length >= 80) throw new Error("Search budget reached");
      searches.push(clock());
      const found = await list("search", {
        part: "snippet", type: "video", videoEmbeddable: "true", videoSyndicated: "true",
        regionCode: "IN", safeSearch: "strict", ...filter, ...paging,
        ...(language ? { relevanceLanguage: language } : {}),
        ...(category === "Live" ? { eventType: "live" } : {}),
        q: [query, category === "Podcasts" ? "podcast" : ""].filter(Boolean).join(" ") || (language === "hi" ? "भारत" : "India"),
      });
      next = found.nextPageToken;
      const ids = found.items.map(item => item.id?.videoId).filter(value => idPattern.test(value));
      data = ids.length ? await list("videos", { ...details, id: ids.join(",") }) : { items: [] };
    } else {
      data = await list("videos", { ...details, ...filter, ...paging, chart: "mostPopular", regionCode: "IN" });
      next = data.nextPageToken;
    }
    const items = data.items.filter(available).filter(row => !id || row.id === id).map(card);
    return { items, next: next || null };
  }
  return async (input = {}) => {
    const query = field(input.query, "query", 100, true);
    const token = field(input.token, "token", 300, true);
    const language = field(input.language, "language", 2, true);
    const category = field(input.category, "category", 40, true) || "All";
    const id = field(input.id, "video", 11, true);
    if (!supported.has(category) || !["", "hi", "en"].includes(language) || (id && !idPattern.test(id))) {
      throw new ApiError(400, "Unsupported video filter");
    }
    const options = { query, category, language, token, id };
    const key = JSON.stringify(options);
    const now = clock();
    for (const [cacheKey, entry] of cache) if (entry.until <= now) cache.delete(cacheKey);
    if (cache.has(key)) return cache.get(key).result;
    if (pending.has(key)) return pending.get(key);
    if (!process.env.YOUTUBE_API_KEY) return { items: [], unavailable: true, disabled: true };
    if (cooldown > now || pending.size >= 8) return { items: [], unavailable: true };
    const work = discover(options).then(result => {
      if (cache.size >= 150) cache.delete(cache.keys().next().value);
      cache.set(key, { result, until: clock() + ttl });
      return result;
    }).catch(() => ({ items: [], unavailable: true })).finally(() => pending.delete(key));
    pending.set(key, work);
    return work;
  };
}
export const discoverYoutube = youtubeService();
