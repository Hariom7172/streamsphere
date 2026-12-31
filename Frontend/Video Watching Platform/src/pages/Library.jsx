import MembershipLink from "../components/MembershipLink";
import Avatar from "../components/Avatar";
import ChannelCover from "../components/ChannelCover";
import { ReportButton } from "./Moderation";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useResource, useAction } from "../hooks/useResource";
import { Feedback, Pager, ActionError } from "../components/common/Feedback";
import VideoGrid from "../components/VideoGrid";
import api from "../services/api";

export function Library({ history = false, section }) {
  const [page, setPage] = useState(1);
  const later = section === "watch-later";
  const title = history ? "Watch history" : !section ? "Liked videos" : later ? "Watch later" : "Continue watching";
  const feed = useResource(history ? "/users/watch-history" : "/" + (section || "likes/videos") + "?page=" + page);
  const action = useAction();
  return <section className="space-y-5">
    <h1>{title}</h1>
    <Feedback resource={feed} /><ActionError action={action} />
    {feed.data && <VideoGrid videos={history ? feed.data : section ? feed.data.items : feed.data.items.map(like => like.videoId).filter(Boolean)}
      actions={later ? video => <button className="btn secondary" disabled={action.pending} onClick={() => action.run(async () => {
        await api.delete("/watch-later/" + video._id);
        if (feed.data.items.length === 1 && page > 1) setPage(page - 1);
        else feed.reload();
      })}>Remove</button> : undefined} />}
    {!history && <Pager data={feed.data} onPage={setPage} />}
  </section>;
}

export function Subscriptions() {
  const [page, setPage] = useState(1);
  const feed = useResource("/subscriptions?page=" + page);
  const action = useAction();
  return <section className="space-y-5">
    <div className="row justify-between"><h1>Subscriptions</h1><Link className="btn secondary" to="/feed">Following feed</Link></div>
    <Feedback resource={feed} />
    <ActionError action={action} />
    {feed.data?.items.length === 0 && <p className="muted">Subscribe from a video or channel to see creators here.</p>}
    {feed.data?.items.map(({ channel }) => channel && <div className="panel row justify-between" key={channel._id}>
      <Link to={"/channel/" + encodeURIComponent(channel.username)} className="link row">
        <Avatar src={channel.avatar} size={40} />@{channel.username}
      </Link>
      <button className="btn secondary" disabled={action.pending} onClick={() => action.run(async () => {
        await api.delete("/subscriptions/" + channel._id);
        if (feed.data.items.length === 1 && page > 1) setPage(page - 1);
        feed.reload();
      })}>Unsubscribe</button>
    </div>)}
    <Pager data={feed.data} onPage={setPage} />
  </section>;
}

export function ChannelInfo({ username, existing }) {
  const { user } = useAuth();
  const fetched = useResource(existing ? null : "/users/channel-profile/" + encodeURIComponent(username));
  const profile = existing || fetched;
  const action = useAction();
  const creator = profile.data;
  if (!creator) return <Feedback resource={profile} />;
  return <div className="row justify-between">
    <Link className="row" to={"/channel/" + encodeURIComponent(username)}>
      <Avatar src={creator.avatar} size={48} />
      <div><p className="font-semibold">{creator.fullname}</p>
        <p className="muted">@{creator.username} · {creator.subscribersCount} subscribers</p></div>
    </Link>
    {!user ? <Link to="/login" className="link">Log in to subscribe</Link> :
      user._id !== creator._id && <button className={creator.isSubscribed ? "btn secondary" : "btn"}
        disabled={action.pending} onClick={() => action.run(async () => {
          await api[creator.isSubscribed ? "delete" : "put"]("/subscriptions/" + creator._id);
          profile.reload();
        })}>{creator.isSubscribed ? "Unsubscribe" : "Subscribe"}</button>}
    {user && (user._id === creator._id ? <Link className="link" to="/settings">Edit profile</Link> :
      <ReportButton type="user" id={creator._id} />)}
    <ActionError action={action} />
  </div>;
}

function CreatorVideos({ owner, manage }) {
  const [page, setPage] = useState(1);
  const feed = useResource("/videos?userId=" + owner + "&page=" + page);
  const action = useAction();
  return <>
    <Feedback resource={feed} />
    <ActionError action={action} />
    {feed.data && <VideoGrid videos={feed.data.videos} actions={manage ? video =>
      <div className="row">
        {video.takenDown ? <Link className="link" to="/reports">Review takedown</Link> :
          <Link className="btn secondary" to={"/videos/" + video._id + "/edit"}>Edit</Link>}
        <button className="btn danger" disabled={action.pending} onClick={() => {
          if (!window.confirm("Delete this video and its comments permanently?")) return;
          action.run(async () => {
            await api.delete("/videos/" + video._id);
            if (feed.data.videos.length === 1 && page > 1) setPage(page - 1);
            feed.reload();
          });
        }}>Delete</button>
      </div> : undefined} />}
    <Pager data={feed.data} onPage={setPage} />
  </>;
}

export function Channel({ manage = false }) {
  const { user } = useAuth();
  const { username = user?.username } = useParams();
  const profile = useResource(manage ? null : "/users/channel-profile/" + encodeURIComponent(username));
  const owner = manage ? user : profile.data;
  if (!owner) return <Feedback resource={profile} />;
  return <section className="space-y-6">
    <div className="row justify-between">
      <h1>{manage ? "My videos" : owner.fullname}</h1>
      {owner._id === user?._id && <Link className="btn" to={manage ? "/upload" : "/videos"}>{manage ? "Upload video" : "Manage videos"}</Link>}
    </div>
    <ChannelCover owner={owner} />
    {owner._id === user?._id && <MembershipLink />}
    {owner._id === user?._id && <Link className="link inline-block" to="/studio">
      {owner.coverImage ? "Change cover image" : "Add cover image"} in Creator Studio
    </Link>}
    {!manage && <ChannelInfo username={username} existing={profile} />}
    <CreatorVideos key={owner._id} owner={owner._id} manage={manage} />
  </section>;
}
