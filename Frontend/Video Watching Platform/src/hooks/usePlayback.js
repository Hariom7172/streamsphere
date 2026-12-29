import { useEffect, useRef, useState } from "react";
import api from "../services/api";

export function usePlayback(video, user) {
  const player = useRef(null);
  const [syncError, setSyncError] = useState(false);
  useEffect(() => {
    const element = player.current;
    if (!user || !video.isPublished || !element) return;
    let busy = false, next, saved = video.position, last = 0, active = true;
    async function sync() {
      if (!element.played.length || !Number.isFinite(element.currentTime)) return;
      next = element.ended ? 0 : Math.floor(element.currentTime);
      if (busy) return;
      busy = true;
      while (active && next !== saved) {
        const position = next;
        try {
          await api.put("/videos/" + video._id + "/progress", { position });
          saved = position;
          setSyncError(false);
        } catch { setSyncError(true); break; }
      }
      busy = false;
    }
    const tick = () => {
      if (Date.now() - last >= 15000) { last = Date.now(); sync(); }
    };
    const hidden = () => { if (document.hidden) sync(); };
    element.addEventListener("timeupdate", tick);
    element.addEventListener("pause", sync);
    element.addEventListener("ended", sync);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      active = false;
      element.removeEventListener("timeupdate", tick);
      element.removeEventListener("pause", sync);
      element.removeEventListener("ended", sync);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [user, video]);
  return { player, syncError };
}
