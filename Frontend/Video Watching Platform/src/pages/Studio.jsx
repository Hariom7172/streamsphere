import CreatorExport from "../components/CreatorExport";
import ProfilePicture from "../components/ProfilePicture";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useResource, useAction } from "../hooks/useResource";
import { Feedback, ActionError, Pager } from "../components/common/Feedback";
import api from "../services/api";

function Activity({ items }) {
  const verbs = { like: "liked your post", subscription: "subscribed to your channel", comment: "commented on your video" };
  if (!items.length) return <p className="muted">New likes, comments and subscriptions will appear here.</p>;
  return items.map(item => <article key={item._id} className="py-3">
    <p>{!item.read && <span className="eyebrow">New · </span>}
      {item.actor ? <Link className="link" to={"/channel/" + encodeURIComponent(item.actor.username)}>@{item.actor.username}</Link> : "Someone"}
      {" "}{verbs[item.kind]}
      {item.video && <Link className="link" to={"/watch/" + item.video._id}> · {item.video.title}</Link>}
    </p>
    <time className="muted" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
  </article>);
}

export function Notifications() {
  const [page, setPage] = useState(1);
  const feed = useResource("/notifications?page=" + page);
  const action = useAction();
  return <section className="mx-auto max-w-3xl space-y-4">
    <div className="row justify-between"><h1>Notifications</h1>
      {!!feed.data?.unread && <button className="btn secondary" disabled={action.pending} onClick={() =>
        action.run(async () => { await api.patch("/notifications"); feed.reload(); })}>Mark all as read ({feed.data.unread})</button>}
    </div>
    <ActionError action={action} /><Feedback resource={feed} />
    {feed.data && <div className="panel"><Activity items={feed.data.items} /></div>}
    <Pager data={feed.data} onPage={setPage} />
  </section>;
}

export function Studio() {
  const feed = useResource("/studio");
  const { stats, popular, recent } = feed.data || {};
  return <section className="space-y-6">
    <div className="row justify-between"><h1>Creator Studio</h1>
      <div className="row"><Link className="btn secondary" to="/videos">Manage videos</Link>
        <Link className="btn" to="/upload">Upload video</Link></div>
    </div>
    <CreatorExport />
    <ProfilePicture name="avatar" label="Avatar" endpoint="update-avatar" />
    <ProfilePicture name="coverImage" label="Cover image" endpoint="update-cover-image" banner />
    <Feedback resource={feed} />
    {feed.data && <>
    <p className="muted">Current totals for published videos and channel subscribers. Activity collection starts with the 28 December 2026 update.</p>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
      {["videos","views","subscribers","likes","comments"].map(key => <div key={key} className="panel">
        <p className="muted capitalize">{key === "videos" ? "Published" : key}</p>
        <p className="text-3xl font-bold mt-3 tabular-nums">{stats[key].toLocaleString()}</p>
      </div>)}
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="panel space-y-5"><h2>Popular videos</h2>
        {!popular.length && <p className="muted">Publish a video to see its performance.</p>}
        {popular.map(video => <Link key={video._id} className="block" to={"/watch/" + video._id}>
          <div className="row justify-between"><span className="link">{video.title}</span>
            <span className="muted">{video.views.toLocaleString()} views</span></div>
          <progress aria-label={"Views for " + video.title} className="w-full" max={popular[0].views || 1} value={video.views} />
        </Link>)}
      </div>
      <div className="panel"><h2>Recent activity</h2><Activity items={recent} /></div>
    </div>
    </>}
  </section>;
}
