import { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext } from "./AuthContext";

const guest = { user: null, history: [], later: [] };

export default function ViewerAuthProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [notice, setNotice] = useState("");
  const channel = useRef(null);
  const queue = useRef(Promise.resolve());
  const epoch = useRef(0);
  const request = useCallback(data => {
    const current = epoch.current;
    const run = async () => {
      if (current !== epoch.current) throw new Error("Session changed. Try again.");
      const response = await fetch("/api/library", {
        method: data ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
        headers: { "X-StreamSphere": "1", ...(data && { "Content-Type": "application/json" }) },
        body: data && JSON.stringify(data), signal: AbortSignal.timeout(data?.avatar || data?.coverImage ? 50000 : 20000),
      });
      const result = await response.json();
      if (current !== epoch.current) throw new Error("Session changed. Try again.");
      if (!response.ok) {
        if (data?.account && (response.status === 401 || result.error?.startsWith("Your account changed"))) setProfile(guest);
        throw new Error(result.error || "Please try again.");
      }
      if (result.registered) return;
      // List mutations omit the banner so each play event returns a small response.
      setProfile(previous => data?.account && data.action !== "channel" &&
        previous?.user?.username === result.user?.username ? { ...result, user: previous.user } : result);
      if (data) channel.current?.postMessage("update");
    };
    const pending = queue.current.then(run);
    queue.current = pending.catch(() => {});
    return pending;
  }, []);

  useEffect(() => {
    function sync() {
      request().catch(() => setProfile(guest));
    }
    function refresh() {
      epoch.current++;
      setProfile(null);
      sync();
    }
    sync();
    const bus = typeof BroadcastChannel === "function" ? new BroadcastChannel("ss-viewer") : null;
    channel.current = bus;
    if (bus) bus.onmessage = sync;
    function restore(event) { if (event.persisted) refresh(); }
    function visible() { if (!document.hidden) sync(); }
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", visible);
    return () => {
      bus?.close();
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [request]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  const username = profile?.user?.username;
  const expires = profile?.preview?.endsAt;
  useEffect(() => {
    if (!expires) return;
    let timer;
    function refreshPlan() {
      const remaining = expires - Date.now();
      if (remaining > 0) timer = setTimeout(refreshPlan, Math.min(remaining, 86400000));
      else request().catch(() => setNotice("Reload to refresh your plan."));
    }
    refreshPlan();
    return () => clearTimeout(timer);
  }, [expires, request]);
  const update = useCallback(async (action, id, list) => {
    try {
      await request({ action, id, list, account: username });
      return true;
    } catch (error) {
      setNotice(error.message || "Please try again.");
      return false;
    }
  }, [request, username]);
  return <AuthContext.Provider value={{ ...(profile || guest), loading: !profile, request, update }}>
    {children}
    {notice && <div className="notice" role="alert">{notice}</div>}
  </AuthContext.Provider>;
}
