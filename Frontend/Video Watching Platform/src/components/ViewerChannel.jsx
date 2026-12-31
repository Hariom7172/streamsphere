import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { Camera, Check, Copy, Globe, ImagePlus, Lock, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "../context/useAuth";
import Avatar from "./Avatar";
import ChannelCover from "./ChannelCover";

function crop(bitmap, position, avatar) {
  const canvas = document.createElement("canvas");
  canvas.width = avatar ? 400 : 1600;
  canvas.height = 400;
  const ctx = canvas.getContext("2d");
  const scale = Math.max(canvas.width / bitmap.width, 400 / bitmap.height);
  const width = scale * bitmap.width;
  const height = scale * bitmap.height;
  ctx.fillStyle = "#14172b";
  ctx.fillRect(0, 0, 1600, 400);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (canvas.width - width) * position / 100, (400 - height) * position / 100, width, height);
  const jpeg = canvas.toDataURL("image/jpeg", 0.88);
  return jpeg.length <= 900000 ? jpeg : canvas.toDataURL("image/jpeg", 0.72);
}

export function CoverPicker({ value, onChange, onReading, disabled, avatar = false }) {
  const field = avatar ? "avatar" : "coverImage";
  const label = avatar ? "avatar" : "cover image";
  const input = useRef(null);
  const bitmap = useRef(null);
  const generation = useRef(0);
  const [error, setError] = useState("");
  const [position, setPosition] = useState(50);
  const [axis, setAxis] = useState("");
  useEffect(() => {
    const current = generation.current;
    return () => {
      generation.current = current - 1;
      bitmap.current?.close();
    };
  }, []);

  async function choose(file) {
    if (!file || disabled) return;
    const attempt = ++generation.current;
    setError("");
    onReading(true);
    let decoded;
    try {
      if (!["image/jpeg","image/png","image/webp"].includes(file.type) ||
        file.size === 0 || file.size > 5 * 1024 * 1024) throw new Error();
      decoded = await createImageBitmap(file);
      if (attempt !== generation.current) return;
      const next = crop(decoded, 50, avatar);
      if (!next.startsWith("data:image/jpeg;base64,") || next.length > 900000) throw new Error();
      bitmap.current?.close();
      bitmap.current = decoded;
      setPosition(50);
      setAxis(decoded.width === decoded.height * (avatar ? 1 : 4) ? "" : decoded.width > decoded.height * (avatar ? 1 : 4) ? "horizontal" : "vertical");
      onChange(next);
    } catch {
      if (attempt === generation.current) setError("Could not load this image. Choose a valid JPG, PNG or WebP up to 5 MB.");
    } finally {
      if (decoded !== bitmap.current) decoded?.close();
      if (attempt === generation.current) onReading(false);
    }
  }
  function remove() {
    generation.current++;
    bitmap.current?.close();
    bitmap.current = null;
    setAxis("");
    setError("");
    onReading(false);
    onChange(null);
  }
  return <div className="grid gap-2 min-w-0">
    <div className="row justify-between">
      <label className="font-semibold" htmlFor={field}>{avatar ? "Profile avatar" : "Channel cover image"} <span className="muted font-normal">(optional)</span></label>
      {value && <button disabled={disabled} className="link row text-sm" type="button" onClick={remove}>
        <Trash2 size={15} />Remove {avatar ? "avatar" : "cover"}</button>}
    </div>
    <input id={field} name={field} type="file" className="hidden" ref={input} disabled={disabled}
      accept="image/jpeg,image/png,image/webp" onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = "";
        choose(file);
      }} />
    <button type="button" disabled={disabled} className={avatar ? "channel-picker portrait-picker" : "channel-picker"} aria-describedby={field + "-hint"}
      aria-label={(value ? "Change " : "Upload ") + label} onClick={() => input.current.click()}
      onDragOver={event => event.preventDefault()} onDrop={event => {
        event.preventDefault();
        choose(event.dataTransfer.files[0]);
      }}>
      {avatar ? <span className="row p-4"><Avatar size={74} src={value} alt="Avatar preview" /><span className="row"><Camera size={18} />{value ? "Change avatar" : "Upload avatar"}</span></span> : value ? <>
        <img className="w-full aspect-[4/1]" alt="Cover preview" src={value} />
        <span className="change-cover"><Camera size={16} />Change</span>
      </> : <span className="grid justify-items-center gap-2 py-6"><ImagePlus size={28} />
        <strong>Upload cover image</strong></span>}
    </button>
    {axis && <label className="grid gap-1 text-sm">Adjust {axis} {avatar ? "avatar " : ""}crop
      <input type="range" min="0" max="100" disabled={disabled} value={position}
        onChange={event => {
          setPosition(event.target.value);
          onChange(crop(bitmap.current, Number(event.target.value), avatar));
        }} /></label>}
    <p id={field + "-hint"} className="muted text-sm">JPG, PNG or WebP up to 5 MB · Recommended {avatar ? "400 × 400" : "1600 × 400"}</p>
    {error && <p role="alert" className="problem">{error}</p>}
  </div>;
}

function Banner({ channel, username }) {
  return <div className="channel-banner">
    {channel?.coverImage ? <ChannelCover owner={{ fullname: channel.name, coverImage: channel.coverImage }} /> :
      <div className="channel-placeholder" aria-hidden="true" />}
    <div className="channel-heading">
      <Avatar src={channel?.avatar} alt="Channel avatar" size={76} />
      <div className="min-w-0"><h1>{channel?.name || username}</h1><p className="muted">@{username}</p></div>
    </div>
  </div>;
}

function ChannelEditor({ user }) {
  const { request } = useAuth();
  const { channel, username } = user;
  const [name, setName] = useState(channel?.name || username);
  const [version, setVersion] = useState(channel?.version ?? null);
  const [cover, setCover] = useState();
  const [avatar, setAvatar] = useState();
  const [avatarReading, setAvatarReading] = useState(false);
  const [published, setPublished] = useState(channel?.published || false);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState(!channel);
  const path = "/channel/" + username;
  async function save(event) {
    event.preventDefault();
    if (busy || reading || avatarReading) return;
    setError("");
    setBusy(true);
    try {
      await request({ action: "channel", account: username, version,
        channelName: name, coverImage: cover, avatar, published });
      setCover(undefined); setAvatar(undefined);
      setEditing(false);
      setStatus(published ? "Channel published." : "Channel saved privately.");
    } catch (err) { setError(err.message || "Could not save. Please try again."); }
    finally { setBusy(false); }
  }
  function reset(edit) {
    setVersion(channel?.version ?? null);
    setName(channel?.name || username);
    setPublished(channel?.published || false);
    setCover(undefined); setAvatar(undefined);
    setCopied(false);
    setStatus("");
    setError("");
    setEditing(edit);
  }
  return <section className="max-w-5xl mx-auto space-y-5">
    <div className="row justify-between"><p className="eyebrow">My Channel</p><Link className="link" to="/plans">Free plan</Link></div>
    {channel && !editing && <Banner channel={channel} username={username} />}
    {status && <p role="status">{status}</p>}
    {editing ? <form className="panel grid gap-5 max-w-2xl mx-auto" onSubmit={save}>
      <h1>{channel ? "Edit channel" : "Create your channel"}</h1>
      <label>Channel name<input className="field" name="channelName" value={name}
        onChange={e => setName(e.target.value)} maxLength={60} required disabled={busy} /></label>
      <CoverPicker value={cover === undefined ? channel?.coverImage : cover} onChange={setCover} onReading={setReading} disabled={busy} />
      <CoverPicker avatar value={avatar === undefined ? channel?.avatar : avatar} onChange={setAvatar} onReading={setAvatarReading} disabled={busy} />
      <label className="flex items-start gap-3">
        <input type="checkbox" className="size-5 shrink-0" checked={published} disabled={busy} onChange={e => setPublished(e.target.checked)} />
        <span><strong>Make my channel public</strong><span className="muted block mt-1">Anyone with the link will see your channel name, @username, avatar and cover. Your library stays private. Only use images you have permission to share.</span></span>
      </label>
      {error && <p role="alert" className="problem">{error}</p>}
      <div className="row">
        <button type="submit" disabled={busy || reading || avatarReading} className="btn">{busy ? "Saving…" : reading ? "Preparing cover…" : "Save channel"}</button>
        {channel && <button type="button" disabled={busy || reading || avatarReading} className="btn secondary" onClick={() => reset(false)}>Cancel</button>}
      </div>
    </form> : <>
      <div className="row justify-between">
        <span className="row muted">{channel.published ? <><Globe size={17} />Public channel</> : <><Lock size={17} />Private draft · Only you can see this</>}</span>
        <button className="btn" onClick={() => reset(true)}><Pencil size={16} />Edit channel</button>
      </div>
      {channel.published ? <div className="panel row justify-between">
        <Link className="link break-all" to={path}>{location.origin + path}</Link>
        <button type="button" className="btn secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(location.origin + path); setCopied(true); }
          catch { setStatus("Copy the channel address shown below."); }
        }}>{copied ? <><Check size={16} />Copied</> : <><Copy size={16} />Copy link</>}</button>
      </div> : <p className="muted">To share your channel, choose Edit channel, select “Make my channel public” and save.</p>}
    </>}
  </section>;
}

function PublicChannel({ username }) {
  const [result, setResult] = useState(null);
  const { user, subscriptions = [], update } = useAuth();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/library?channel=" + encodeURIComponent(username), {
      credentials: "omit", signal: controller.signal, cache: "no-store", headers: { "X-StreamSphere": "1" },
    }).then(async response => {
      if (response.status === 404) return { missing: true };
      if (!response.ok) throw new Error();
      return response.json();
    }).then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    return () => controller.abort();
  }, [username]);
  if (!result) return <p role="status">Loading channel…</p>;
  if (result.missing) return <h1>Channel unavailable</h1>;
  if (result.error) return <p role="alert">Unable to load this channel. <button className="link" onClick={() => location.reload()}>Retry</button></p>;
  return <section className="space-y-5 max-w-5xl mx-auto">
    <Banner channel={result} username={username} />
    {user?.username === username && <Link className="btn" to="/channel">Manage my channel</Link>}
    {user && user.username !== username && <button className="btn" aria-pressed={subscriptions.includes(username)} onClick={() => update(subscriptions.includes(username) ? "unsubscribe" : "subscribe", username)}>{subscriptions.includes(username) ? "Unsubscribe" : "Subscribe"}</button>}
    <p className="muted"><Link className="link" to="/contact">Report a channel</Link> · Include @{username} and the channel link.</p>
  </section>;
}

export function ViewerChannel() {
  const { username } = useParams();
  const { pathname } = useLocation();
  const { user, loading } = useAuth();
  if (username) return <PublicChannel key={username} username={username} />;
  if (loading) return <p role="status">Checking session…</p>;
  if (!user) return <Navigate replace to="/login" state={{ from: pathname }} />;
  return <ChannelEditor key={user.username} user={user} />;
}
