import { Link } from "react-router-dom";
import { BarChart3, Check, CirclePlay, Crown, HardDrive, Image, Lock, ShieldCheck, Sparkles, Upload } from "lucide-react";

const icons = {free: CirclePlay, plus: Sparkles, pro: Crown};
const descriptions = { free: "Watch and create a channel", plus: "Track your leading videos", pro: "Review a larger catalogue" };

export default function PlanCards({ catalog, viewer, user, checkout, busy, error, retry, children }) {
  const active = catalog?.activePlan || "free";
  const order = catalog?.openOrder;
  const enabled = !viewer && catalog?.enabled;
  const features = [
    [Image, "Customization", "Add or change your avatar and channel cover on every plan."],
    [Upload, "Uploads", viewer ? "Creator app only. Up to 100 MB per video and 5 MB per thumbnail, subject to hosting limits." : "Up to 100 MB per video and 5 MB per thumbnail. Hosting limits also apply."],
    [HardDrive, "Storage", "No plan adds a storage allowance."],
    [BarChart3, "Analytics", viewer ? "Video analytics and exports are limited to the protected creator app." : "Studio totals and top videos are included. Exports contain video IDs, dates and view counts."],
    [Lock, "Monetization", "No plan qualifies a channel for payouts."],
  ];
  return <section className="membership">
    <header className="plan-heading">
      <p className="eyebrow">StreamSphere membership</p>
      <h1>Choose your plan</h1>
      <p className="muted">Start on Free without a card. Watching videos and following channels stay free.</p>
    </header>
    {error ? <p className="panel" role="alert">Unable to load plans. <button className="link" onClick={retry}>Try again</button></p> :
    !catalog ? <div className="plan-grid" role="status"><span className="sr-only">Loading plans…</span>
      {[1,2,3].map(i => <div key={i} className="skeleton"><i /><i /><i /></div>)}</div> : <>
      <div className="plan-note"><ShieldCheck size={21} />
        <p>{enabled ? <><strong>Test checkout only.</strong> Use test instruments. No real charge or automatic renewal.</> :
          <><strong>Paid checkout is closed.</strong> Plus and Pro show creator test plans.{viewer && " Viewer accounts stay on Free."}</>}</p>
      </div>
      <div className="plan-grid">
        {catalog.plans.map(plan => {
          const Icon = icons[plan.id];
          const current = user && plan.id === active && !(order?.entitled && !order.planId);
          const resume = order && order.planId === plan.id;
          const available = enabled && plan.amount && !order?.entitled && (!order || (resume && order.orderId));
          const items = plan.amount ? ["Studio analytics", "CSV export by views", "Top " + plan.exportLimit + " published videos"] :
            viewer ? [plan.later + " Watch Later saves",plan.liked + " liked videos",plan.playlists + " private playlists"] :
            ["Studio analytics", "Channel totals", "Top 8 videos in Studio"];
          return <article className={"plan-card tier-" + plan.id} key={plan.id} aria-labelledby={"tier-" + plan.id}>
            <div className="row justify-between">
              <span className="tier-icon"><Icon size={22} /></span>
              {current ? <span className="tier-badge">Current plan</span> : !!plan.amount && <span className="tier-badge">Creator test</span>}
            </div>
            <h2 id={"tier-" + plan.id}>{plan.name}</h2>
            <p className="muted">{descriptions[plan.id]}</p>
            <p className="plan-price"><strong>₹{plan.amount / 100}</strong> {plan.amount ? "/ " + catalog.termDays + " days" : "always"}</p>
            <ul>{items.map(text => <li key={text}><Check size={17} />{text}</li>)}</ul>
            {!user && !plan.amount ? <Link className="btn" to="/login" state={{from:"/plans"}}>Log in for Free</Link> :
              <button className={"btn " + (plan.id === "plus" ? "" : "secondary")} disabled={!available || busy}
                onClick={() => checkout(plan)}>
                {current ? "Current plan" : !plan.amount ? "Free after expiry" : !enabled ? "Checkout closed" :
                  order?.entitled ? "Available after expiry" : order && !available ? "Other order open" :
                  busy ? "Please wait…" : resume ? "Resume " + plan.name : "Upgrade to " + plan.name}
              </button>}
          </article>;
        })}
      </div>
      {children}
      <section className="plan-details">
        <h2>Creator access</h2>
        <dl>{features.map(([Icon,label,text]) => <div key={label}><dt><Icon size={18} />{label}</dt><dd>{text}</dd></div>)}</dl>
      </section>
      <div className="plan-terms muted">
        <p>{viewer ? "Existing library previews keep their original end date. Saved items stay accessible above the Free limit." :
          "Your pass ends after 30 days. To renew, choose a plan again after expiry. Closing checkout does not end an active pass."}</p>
        <p>YouTube playback and ads are unchanged.</p>
      </div>
    </>}
  </section>;
}
