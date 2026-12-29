// Opt-in metadata probe. Never print provider responses, URLs containing secrets or raw error objects.
import { readFile } from "node:fs/promises";
import dotenv from "dotenv";
import { fetchYouTube, youtubeService } from "../src/services/youtube.js";

async function run() {
  if (!process.env.YOUTUBE_API_KEY?.trim()) {
    for (const filename of [".env", ".env.staging.local"]) {
      const data = await readFile(filename).catch(error => {
        if (error.code === "ENOENT") return null;
        throw error;
      });
      if (data) process.env.YOUTUBE_API_KEY = dotenv.parse(data).YOUTUBE_API_KEY?.trim() || "";
      if (process.env.YOUTUBE_API_KEY) break;
    }
  }
  if (!process.env.YOUTUBE_API_KEY?.trim()) {
    console.log("BLOCKED: set YOUTUBE_API_KEY in the backend environment.");
    process.exitCode = 2;
    return;
  }
  const statuses = [];
  const api = youtubeService(async (url, options) => {
    const response = await fetchYouTube(url,options);
    statuses.push(response.status);
    if (!response.ok) {
      const issue = (await response.clone().json().catch(()=>null))?.error;
      const reason = issue?.details?.[0]?.reason || issue?.errors?.[0]?.reason;
      if (["ACCESS_DENIED","API_KEY_IP_ADDRESS_BLOCKED","API_KEY_SERVICE_BLOCKED","API_KEY_INVALID","SERVICE_DISABLED",
        "quotaExceeded","dailyLimitExceeded","videoChartNotFound","forbidden"].includes(reason)) {
        console.log("Provider diagnostic", reason);
      }
    }
    return response;
  });
  const result = await api({ mix: "1" });
  console.log("Provider HTTP statuses", statuses.join(", "));
  console.log("Mixed feed items", result.items.length);
  for (const category of ["Music","Action","Entertainment","Sports","Gaming"]) {
    const count = result.items.filter(item=>item.category===category).length;
    console.log(category, count);
    if (!count) process.exitCode = 1;
  }
  if (!result.items.length) { process.exitCode = 1; return; }
  const sample = result.items.find(item=>item.category==="Action") || result.items[0];
  const detail = await api({id:sample._id});
  if (detail.items[0]?._id !== sample._id) process.exitCode = 1;
  console.log("Metadata checks only. Verify real player behavior separately in a browser.");
}
run().catch(()=>{ console.error("Probe failed. Check server configuration and network access."); process.exitCode=1; });
