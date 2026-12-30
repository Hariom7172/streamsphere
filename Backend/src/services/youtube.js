import { get } from "node:https";
import { ApiError } from "../utils/ApiError.js";
import { field } from "../utils/field.js";

const categories = new Map([
  ["Music", "10"], ["Entertainment", "24"], ["Gaming", "20"], ["Sports", "17"],
  ["Movies", "1"], ["Comedy", "23"], ["Travel", "19"], ["People", "22"],
  ["Education", "27"], ["Technology", "28"], ["News", "25"], ["How-to", "26"],
  ["Cars", "2"], ["Animals", "15"],
]);
// Action is a genre, not a generally assignable YouTube upload category.
const topics = new Map([["Action", "action movie trailer"], ["Podcasts", "podcast"]]);
const homeCategories = ["Music", "Action", "Entertainment", "Sports", "Gaming", "All"];
const supported = new Set(["All", ...categories.keys(), "General", "Live", ...topics.keys()]);
const idPattern = /^[\w-]{11}$/;
const ttl = 600000;

function available(row) {
  const region = row.contentDetails?.regionRestriction;
  const image = row.snippet?.thumbnails?.medium?.url || row.snippet?.thumbnails?.default?.url;
  // Active streams can stay in the uploaded state until the broadcast ends.
  const ready = row.status?.uploadStatus === "processed" ||
    (row.status?.uploadStatus === "uploaded" && row.snippet?.liveBroadcastContent === "live");
  return idPattern.test(row.id) && row.status?.privacyStatus === "public" && row.status.embeddable === true &&
    ready && row.snippet?.title && /^https:\/\/i\.ytimg\.com\//.test(image) &&
    row.contentDetails?.contentRating?.ytRating !== "ytAgeRestricted" &&
    !region?.blocked?.includes("IN") && (!region?.allowed || region.allowed.includes("IN"));
}

function card(row, category) {
  const { title, channelTitle, thumbnails } = row.snippet;
  const definition = row.contentDetails?.definition;
  return { _id: row.id, title, source: "youtube", thumbnail: (thumbnails.medium || thumbnails.default).url,
    channelTitle, ...(/^UC[\w-]{22}$/.test(row.snippet.channelId) && { channelId: row.snippet.channelId }),
    ...(category && category !== "All" && category !== "General" ? { category } : {}),
    ...(["hd", "sd"].includes(definition) ? { definition } : {}) };
}

function blend(pages) {
  const unique = new Map();
  // One result from each available subject before taking its second result.
  for (let index = 0; index < 18 && unique.size < 18; index++) {
    for (const page of pages) {
      const item = page.items[index];
      if (item && !unique.has(item._id)) unique.set(item._id, item);
      if (unique.size === 18) break;
    }
  }
  return { items: [...unique.values()], next: pages.at(-1).next || null,
    ...(pages.every(page => page.unavailable) ? { unavailable: true } : {}) };
}

// Match the server key's IPv4 allowlist even on a dual-stack network.
// Limit this to YouTube. Other clients (including MongoDB) keep their DNS settings.
export function fetchYouTube(url, { headers, signal }) {
  if (url.origin !== "https://www.googleapis.com" || !url.pathname.startsWith("/youtube/v3/")) {
    throw new Error("Unexpected discovery endpoint");
  }
  return new Promise((resolve, reject) => {
    // https.get never follows redirects, so the key stays on Google's endpoint.
    get(url, { family: 4, headers, signal }, response => {
      const chunks = [];
      let size = 0;
      response.on("error", reject);
      response.on("data", chunk => {
        size += chunk.length;
        if (size > 4 * 1024 * 1024) response.destroy(new Error("Discovery response too large"));
        else chunks.push(chunk);
      });
      response.on("end", () => {
        const status = response.statusCode;
        if (!(status >= 200 && status < 600)) return reject(new Error("Unexpected discovery status"));
        resolve(new Response([204, 205, 304].includes(status) ? null : Buffer.concat(chunks), { status }));
      });
    }).on("error", reject);
  });
}

export function youtubeService(transport = fetchYouTube, clock = Date.now) {
  const cache = new Map(), pending = new Map();
  let cooldown = 0, searches = [];
  async function list(resource, fields) {
    const url = new URL("https://www.googleapis.com/youtube/v3/" + resource);
    url.search = new URLSearchParams(fields);
    const result = await transport(url, {
      headers: { "x-goog-api-key": process.env.YOUTUBE_API_KEY.trim() }, redirect: "error", signal: AbortSignal.timeout(6000),
    });
    if (result.status === 403 || result.status === 429) cooldown = clock() + 300000;
    if (!result.ok) {
      // Some regions have no popularity chart for a specific category.
      if (resource === "videos" && fields.chart && [400,404].includes(result.status)) {
        const problem = await result.json();
        if (problem.error?.errors?.some(item => item.reason === "videoChartNotFound" ||
          (fields.videoCategoryId && result.status === 404 && item.reason === "notFound"))) return { items: [] };
      }
      throw new Error("Provider unavailable");
    }
    return result.json();
  }
  async function discover({ query, category, language, token, id }) {
    const details = { part: "snippet,status,contentDetails" };
    const paging = { maxResults: 18, ...(token ? { pageToken: token } : {}) };
    const filter = categories.has(category) ? { videoCategoryId: categories.get(category) } : {};
    let data, next;
    if (id) data = await list("videos", { ...details, id });
    else {
      const search = query || language || category === "Live" || topics.has(category);
      if (!search) {
        data = await list("videos", { ...details, ...filter, ...paging, chart: "mostPopular", regionCode: "IN" });
        next = data.nextPageToken;
      }
      if (search || (!token && filter.videoCategoryId && !data.items?.some(available))) {
        // Keep a local rolling search budget in addition to upstream project quotas.
        searches = searches.filter(time => time > clock() - 86400000);
        if (searches.length >= 80) throw new Error("Search budget reached");
        searches.push(clock());
        const found = await list("search", {
          part: "snippet", type: "video", videoEmbeddable: "true", videoSyndicated: "true",
          regionCode: "IN", safeSearch: "strict", ...filter, ...paging,
          ...(language ? { relevanceLanguage: language } : {}),
          // The India eventType chart can be empty even with active broadcasts.
          // Confirm real live status from videos.list before displaying a result.
          q: category === "Live" ? (query ? query + " live" : "India live") :
            [query, topics.get(category)].filter(Boolean).join(" ") || (language === "hi" ? "भारत" : category === "All" ? "India" : category),
        });
        next = found.nextPageToken;
        const ids = found.items.map(item => item.id?.videoId).filter(value => idPattern.test(value));
        data = ids.length ? await list("videos", { ...details, id: ids.join(",") }) : { items: [] };
      }
    }
    const items = data.items.filter(available).filter(row => !id || row.id === id)
      .filter(row => id || category !== "Live" || row.snippet.liveBroadcastContent === "live").map(row => card(row, id ? "" : category));
    return { items, next: next || null };
  }
  async function load(input = {}) {
    const query = field(input.query, "query", 100, true);
    const token = field(input.token, "token", 300, true);
    const language = field(input.language, "language", 2, true);
    const category = field(input.category, "category", 40, true) || "All";
    const id = field(input.id, "video", 11, true);
    if (!supported.has(category) || !["", "hi", "en"].includes(language) || (id && !idPattern.test(id))) {
      throw new ApiError(400, "Unsupported video filter");
    }
    if (!process.env.YOUTUBE_API_KEY?.trim()) return { items: [], unavailable: true, disabled: true };
    if (input.mix === "1" && category === "All" && !query && !language && !token && !id) {
      return blend(await Promise.all(homeCategories.map(category => load({ category }))));
    }
    const options = { query, category, language, token, id };
    const key = JSON.stringify(options);
    const now = clock();
    for (const [cacheKey, entry] of cache) if (entry.until <= now) cache.delete(cacheKey);
    if (cache.has(key)) return cache.get(key).result;
    if (pending.has(key)) return pending.get(key);
    if (cooldown > now || pending.size >= 8) return { items: [], unavailable: true };
    const work = discover(options).then(result => {
      if (cache.size >= 150) cache.delete(cache.keys().next().value);
      // Keep unfiltered category pages longer to limit repeated searches on busy home feeds.
      const lifetime = !query && !id && !language && !token && category !== "Live" ? 3600000 : ttl;
      cache.set(key, { result, until: clock() + lifetime });
      return result;
    }).catch(() => ({ items: [], unavailable: true })).finally(() => pending.delete(key));
    pending.set(key, work);
    return work;
  }
  return load;
}
export const discoverYoutube = youtubeService();
