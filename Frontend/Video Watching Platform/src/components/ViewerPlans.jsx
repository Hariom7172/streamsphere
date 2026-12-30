import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, CirclePlay, Crown, Sparkles, ShieldCheck, ArrowRight } from "lucide-react";
import { useAuth } from "../context/useAuth";

const icons = {free: CirclePlay, plus: Sparkles, pro: Crown};
const descriptions = {
  free: "For everyday viewing",
  plus: "For a growing collection",
  pro: "For your biggest library",
};

export default function ViewerPlans() {
  const { user, preview, loading, update, later, liked = [], playlists = [] } = useAuth();
  const [catalog, setCatalog] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const active = preview?.id || "free";
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let running = true;
    fetch("/api/library?plans=1", {
      headers: { "X-StreamSphere": "1" }, cache:"no-store", credentials:"omit", signal:controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (data.currency !== "INR" || data.plans?.length !== 3 || !data.plans.every(p => Object.hasOwn(icons,p.id))) throw new Error();
      if (running) setCatalog(data);
    }).catch(() => { if (running) setCatalog(false); }).finally(() => clearTimeout(timer));
    return () => { running = false; clearTimeout(timer); controller.abort(); };
  }, [attempt]);

  async function choose(plan) {
    if (busy || active === plan.id) return;
    setBusy(plan.id);
    setNotice("");
    const ok = await update("preview-plan", plan.id);
    if (ok) setNotice(plan.amount ? plan.name + " preview enabled. No payment taken." : "Back on Free. Your library is intact.");
    setBusy("");
  }
  return <section className="membership">
    <header className="plan-heading">
      <p className="eyebrow">StreamSphere membership</p>
      <h1>More room for your library</h1>
      <p className="muted">Watching videos and following channels stay free.</p>
    </header>
    {catalog === false ? <p className="panel" role="alert">Plans are unavailable. <button className="link" onClick={() => {
      setCatalog(null); setAttempt(n => n + 1);
    }}>Try again</button></p> : !catalog || loading ?
      <div className="plan-grid" role="status"><span className="sr-only">Loading plans…</span>
        {[1,2,3].map(i => <div key={i} className="skeleton"><i /><i /><i /></div>)}</div> : <>
      <div className="plan-note"><ShieldCheck size={21} />
        <p>{preview ? <><strong>{catalog.plans.find(p => p.id === active)?.name} preview</strong> until {new Date(preview.endsAt).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}. Switching tiers keeps this end date.</> :
          <><strong>{catalog.previewDays}-day free preview.</strong> Monthly prices are indicative.</>} No card, charges or automatic renewal.</p>
      </div>
      {notice && <p className="text-center" role="status">{notice}</p>}
      <div className="plan-grid">
        {catalog.plans.map(plan => {
          const Icon = icons[plan.id];
          const current = plan.id === active;
          const items = [[plan.later,"Watch Later saves"],[plan.liked,"liked videos"],[plan.playlists,"private playlists"]];
          return <article className={"plan-card tier-" + plan.id} key={plan.id} aria-labelledby={"tier-" + plan.id}>
            <div className="row justify-between">
              <span className="tier-icon"><Icon size={22} /></span>
              {current ? <span className="tier-badge">Current plan</span> : plan.id === "plus" && <span className="tier-badge">Recommended</span>}
            </div>
            <h2 id={"tier-" + plan.id}>{plan.name}</h2>
            <p className="muted">{descriptions[plan.id]}</p>
            <p className="plan-price"><strong>₹{plan.amount / 100}</strong> / month</p>
            <ul>{items.map(([count,text]) => <li key={text}><Check size={17} /><span><strong>{count}</strong> {text}</span></li>)}</ul>
            {user || current ? <button disabled={current || !!busy} className={"btn " + (plan.id === "plus" ? "" : "secondary")}
              onClick={() => choose(plan)}>
              {busy === plan.id ? "Saving…" : current ? "Current plan" : !plan.amount ? "Return to Free" :
                (preview ? "Switch to " : "Preview ") + plan.name}
            </button> : <Link className={"btn " + (plan.id === "plus" ? "" : "secondary")} to="/login" state={{from:"/plans"}}>
              Log in to try {plan.name}<ArrowRight size={16} /></Link>}
          </article>;
        })}
      </div>
      {user && <div className="plan-usage">
        <strong>Your library</strong>
        <Link to="/watch-later">{later.length} saved</Link>
        <Link to="/liked-videos">{liked.length} liked</Link>
        <Link to="/playlists">{playlists.length} playlists</Link>
      </div>}
      <div className="plan-terms muted">
        <p>When a preview ends, you return to Free. All your saved items stay accessible. If you're above a limit, remove items before adding more.</p>
        <p>These plans only expand your StreamSphere library. YouTube playback and ads are unchanged.</p>
      </div>
    </>}
  </section>;
}
