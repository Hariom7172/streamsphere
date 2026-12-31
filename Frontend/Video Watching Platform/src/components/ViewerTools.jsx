import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserRound, Clapperboard, LogOut, ThumbsUp, ListPlus, Plus, Trash2, ChevronDown, Library, ListVideo, Crown } from "lucide-react";
import { useAuth } from "../context/useAuth";
import Avatar from "./Avatar";
import VideoGrid from "./VideoGrid";
import { SaveVideo } from "./ViewerAccount";

export function ProfileMenu() {
  const { user, update } = useAuth();
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const container = useRef(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!container.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return <div className="relative" ref={container}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => { if (e.key === "Escape") { setOpen(false); button.current.focus(); } }}>
    <button className="viewer-profile" aria-label={"Account for " + user.username} aria-expanded={open}
      ref={button} onClick={() => setOpen(!open)}>
      <Avatar src={user.channel?.avatar} /><ChevronDown size={16} />
    </button>
    {open && <nav aria-label="Profile" className="popover account" onClick={e => { if (e.target.closest("a")) setOpen(false); }}>
      <div className="profile-intro"><strong>{user.channel?.name || user.username}</strong><p className="muted">@{user.username}</p></div>
      <Link to="/channel"><UserRound size={18} />My Channel</Link>
      <Link to="/studio"><Clapperboard size={18} />Creator Studio</Link>
      <Link to="/playlists"><Library size={18} />Playlists</Link>
      <Link to="/plans"><Crown size={18} />Membership plans · Free</Link>
      <button onClick={async () => { if (await update("logout")) navigate("/",{replace:true}); }}><LogOut size={18} />Logout</button>
    </nav>}
  </div>;
}

const channelKey = item => item?.source === "youtube" ? (item.channelId ? "yt:" + item.channelId : "") : "ss:motion";

function CreateList() {
  const { update } = useAuth();
  const [busy, setBusy] = useState(false);
  return <form className="row" onSubmit={async e => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    if (await update("create-list", undefined, form.elements.list.value)) form.reset();
    setBusy(false);
  }}>
    <input aria-label="Playlist name" name="list" placeholder="New playlist name" className="field flex-1 min-w-36" required maxLength={48} />
    <button className="btn" disabled={busy}><Plus size={16} />Create playlist</button>
  </form>;
}

export function WatchActions({ id, video }) {
  const { user, liked = [], subscriptions = [], playlists = [], update } = useAuth();
  if (!user) return null;
  const love = liked.includes(id);
  const channel = channelKey(video);
  const following = subscriptions.includes(channel);
  return <div className="row">
    <SaveVideo id={id} />
    <button className="btn secondary" aria-pressed={love} onClick={() => update(love ? "unlike" : "like", id)}>
      <ThumbsUp size={17} />{love ? "Liked" : "Like"}</button>
    {channel && <button className="btn" aria-pressed={following} onClick={() => update(following ? "unsubscribe" : "subscribe",channel)}>
      {following ? "Unsubscribe" : "Subscribe"}</button>}
    <details className="basis-full">
      <summary className="link inline-flex gap-2 items-center py-2"><ListPlus size={19} />Save to playlist</summary>
      <div className="panel space-y-3 max-w-xl">
        {playlists.map(list => <label className="row" key={list.name}>
          <input type="checkbox" className="size-5" checked={list.videos.includes(id)}
            onChange={e => update(e.target.checked ? "add-item" : "remove-item", id, list.name)} />
          <span>{list.name}</span></label>)}
        <CreateList />
      </div>
    </details>
  </div>;
}

export function Playlists({ cards, keyOf }) {
  const { playlists = [], update } = useAuth();
  return <section className="space-y-5">
    <h1>Playlists</h1>
    <div className="panel max-w-xl"><CreateList /></div>
    {!playlists.length && <p className="muted">Create your first playlist, then add videos from a watch page.</p>}
    {playlists.map(list => <details key={list.name} className="panel">
      <summary><ListVideo className="inline mr-2" size={19} /><strong>{list.name}</strong> · {list.videos.length} videos</summary>
      <div className="grid gap-4 mt-4">
        <VideoGrid videos={cards(list.videos)} empty="Use Save to playlist while watching a video."
          actions={item => <button className="btn secondary" onClick={() => update("remove-item",keyOf(item),list.name)}>Remove from playlist</button>} />
        <button className="btn danger justify-self-start" onClick={() => {
          if (window.confirm("Delete this playlist?")) update("delete-list",undefined,list.name);
        }}><Trash2 size={16} />Delete playlist</button>
      </div>
    </details>)}
  </section>;
}

export function Subscriptions({ catalog, status }) {
  const { subscriptions = [], update } = useAuth();
  const videos = catalog.filter(item => subscriptions.includes(channelKey(item)));
  return <section className="space-y-5">
    <div className="row justify-between"><h1>Subscriptions</h1>
      <Link to="/plans" className="btn secondary"><Crown size={17} />Membership plans</Link>
    </div>
    <p className="muted">Follow channels here on StreamSphere. Your YouTube account stays separate.</p>
    {subscriptions.map(id => {
      const title = id === "ss:motion" ? "Motion Lab" : videos.find(v => channelKey(v) === id)?.channelTitle;
      return <div className="panel row justify-between" key={id}>
        {id.startsWith("yt:") ? <a className="link" href={"https://www.youtube.com/channel/" + id.slice(3)}>{title || "YouTube channel " + id.slice(3)}</a> :
          <Link className="link" to={title ? "/motion-lab" : "/channel/" + id}>{title || "@" + id}</Link>}
        <button className="btn secondary" onClick={() => update("unsubscribe",id)}>Unsubscribe</button>
      </div>;
    })}
    {status}
    <VideoGrid videos={videos} empty={subscriptions.length ? "No videos from these channels in the current collection." : "Subscribe from a watch page or a public creator profile."} />
    <Link className="link" to="/explore">Explore videos</Link>
  </section>;
}
