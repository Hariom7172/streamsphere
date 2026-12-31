import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PlanCards from "./PlanCards";
import { useAuth } from "../context/useAuth";

export default function ViewerPlans() {
  const { user, loading, later, liked = [], playlists = [] } = useAuth();
  const [catalog, setCatalog] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let running = true;
    fetch("/api/library?plans=1", {
      headers: { "X-StreamSphere": "1" }, cache:"no-store", credentials:"omit", signal:controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (data.currency !== "INR" || data.plans?.length !== 3 || data.plans.map(p => p.id).join() !== "free,plus,pro" ||
          data.checkoutEnabled !== false) throw new Error();
      if (running) setCatalog(data);
    }).catch(() => { if (running) setCatalog(false); }).finally(() => clearTimeout(timer));
    return () => { running = false; clearTimeout(timer); controller.abort(); };
  }, [attempt]);

  return <PlanCards viewer user={user} catalog={!loading && catalog} error={catalog === false}
    retry={() => { setCatalog(null); setAttempt(n => n + 1); }}>
    {user && <div className="plan-usage">
      <strong>Your library</strong>
      <Link to="/watch-later">{later.length} saved</Link>
      <Link to="/liked-videos">{liked.length} liked</Link>
      <Link to="/playlists">{playlists.length} playlists</Link>
    </div>}
  </PlanCards>;
}
