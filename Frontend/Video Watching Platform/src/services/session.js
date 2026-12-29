export function internalRoute(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
      value.includes("\\") || [...value].some(char => char.charCodeAt(0) < 32)) return "/";
  try {
    const url = new URL(value, "https://local.invalid");
    if (url.origin !== "https://local.invalid" || url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search + url.hash;
  } catch { return "/"; }
}

const key = "streamsphere:session";
const channel = typeof window !== "undefined" && typeof document !== "undefined" &&
  typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(key) : null;

export function signalSession() {
  if (channel) channel.postMessage("recheck");
  else {
    try { localStorage.setItem(key, crypto.randomUUID()); }
    catch { /* Recheck on page restoration if storage is unavailable. */ }
  }
}

export function observeSession(recheck) {
  const storage = event => { if (event.key === key) recheck(); };
  const restored = event => { if (event.persisted) recheck(); };
  channel?.addEventListener("message", recheck);
  window.addEventListener("storage", storage);
  window.addEventListener("pageshow", restored);
  window.addEventListener("streamsphere:changed", recheck);
  return () => {
    channel?.removeEventListener("message", recheck);
    window.removeEventListener("storage", storage);
    window.removeEventListener("pageshow", restored);
    window.removeEventListener("streamsphere:changed", recheck);
  };
}

export function withSessionLock(action) {
  if (typeof document !== "undefined" && navigator.locks) return navigator.locks.request(key, action);
  return action();
}
