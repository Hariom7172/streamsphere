import { Original } from "./Discovery";
import { ReportButton } from "./Moderation";
import { usePlayback } from "../hooks/usePlayback";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useAction, useResource } from "../hooks/useResource";
import { Feedback, ActionError } from "../components/common/Feedback";
import { ChannelInfo } from "./Library";
import { Playlists } from "./Playlists";
import Messages from "./Messages";
import api from "../services/api";

function Player({ video }) {
  const { user } = useAuth();
  const viewed = useRef(false);
  const [eventId] = useState(() => Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"));
  const [views, setViews] = useState(video.views);
  const [later, setLater] = useState(video.later);
  const { player, syncError } = usePlayback(video, user);
  const track = useRef(null);
  useEffect(() => {
    if (!video.captions || !track.current) return;
    const url = URL.createObjectURL(new Blob([video.captions], { type: "text/vtt" }));
    track.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [video.captions]);
  const [liked, setLiked] = useState(video.liked);
  const [saving, setSaving] = useState(false);
  const [playError, setPlayError] = useState(false);
  const [embed, setEmbed] = useState(false);
  const action = useAction();
  const view = useAction();
  const owner = user && user._id === video.owner?._id;
  function record() {
    if (viewed.current || view.pending || !video.isPublished) return;
    view.run(async () => {
      const result = await api.post("/videos/" + video._id + "/views", { eventId });
      viewed.current = true;
      setViews(result.data.data.views);
    });
  }
  return <section className="mx-auto max-w-5xl space-y-5">
    <div className="overflow-hidden rounded-xl bg-black">
      {video.source === "youtube" ? embed ?
        <iframe className="aspect-video min-h-[200px] w-full" referrerPolicy="strict-origin-when-cross-origin" title={video.title} allowFullScreen allow="autoplay"
          src={"https://www.youtube-nocookie.com/embed/" + encodeURIComponent(video.youtubeVideoId) + "?autoplay=1"} /> :
        <button className="aspect-video w-full" onClick={() => { setEmbed(true); record(); }}>Play on YouTube</button> :
        <video ref={player} onLoadedMetadata={e => {
          if (video.position > 0 && video.position < e.target.duration) e.target.currentTime = video.position;
        }} className="aspect-video w-full" controls playsInline preload="metadata" poster={video.thumbnail}
          src={video.videoFile} aria-label={video.title} onPlaying={record} onError={() => setPlayError(true)}>
          {video.captions && <track ref={track} kind="captions" label="Creator captions" default />}
        </video>}
    </div>
    {playError && <p role="alert" className="problem">This video could not be played. Check the connection or file format.</p>}
    {view.error && <div role="alert" className="row">Playback activity could not be saved.
      <button className="btn secondary" onClick={record}>Retry view</button></div>}
    {syncError && <p role="status" className="problem">Progress unavailable. Pause to retry.</p>}
    <h1>{video.title}</h1>
    <div className="row justify-between">
      <p className="muted">{views} views · {video.category}</p>
      <div className="row">
        {owner && !video.takenDown && <Link className="btn secondary" to={"/videos/" + video._id + "/edit"}>Edit video</Link>}
        {user && video.isPublished && <>
          <button className="btn secondary" aria-pressed={liked} disabled={action.pending}
            onClick={() => action.run(async () => {
              const result = await api[liked ? "delete" : "put"]("/likes/videos/" + video._id);
              setLiked(result.data.data.liked);
            })}>{liked ? "Unlike" : "Like"}</button>
          <button className="btn secondary" aria-expanded={saving} onClick={() => setSaving(!saving)}>Save</button>
          <button className="btn secondary" aria-pressed={later} disabled={action.pending} onClick={() =>
            action.run(async () => {
              const response = await api[later ? "delete" : "put"]("/watch-later/" + video._id);
              setLater(response.data.data.later);
            })}>{later ? "Remove from Watch later" : "Watch later"}</button>
          {!owner && <ReportButton type="video" id={video._id} />}
        </>}
      </div>
    </div>
    <ActionError action={action} />
    {saving && <Playlists videoId={video._id} />}
    {video.owner ? <ChannelInfo username={video.owner.username} /> : <p>{video.channelTitle}</p>}
    {video.description && <p className="panel whitespace-pre-wrap">{video.description}</p>}
    {video.isPublished ? <Messages videoId={video._id} /> : <p className="muted">Hidden video. Comments are unavailable.</p>}
  </section>;
}

export default function Watch() {
  const { id } = useParams();
  const original = id.startsWith("original-");
  const video = useResource(original ? null : "/videos/" + encodeURIComponent(id));
  if (original) return <Original key={id} id={id} />;
  return video.data ? <Player key={id} video={video.data} /> : <Feedback resource={video} />;
}
