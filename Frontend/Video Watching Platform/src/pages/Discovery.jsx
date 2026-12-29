import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useResource } from "../hooks/useResource";
import { originals } from "../services/catalog";
import { Feedback } from "../components/common/Feedback";
import VideoGrid from "../components/VideoGrid";

export function ExternalShelf({ category, query }) {
  const [language, prefer] = useState("");
  const [tokens, paginate] = useState([""]);
  const search = new URLSearchParams({ category, query, language, token: tokens.at(-1) });
  if (category === "All" && !query && !language && tokens.length === 1) search.set("mix", "1");
  const feed = useResource("/discovery/youtube?" + search);
  if (feed.data?.unavailable && !language && tokens.length === 1) {
    return feed.data.disabled ? null : <p className="muted">YouTube discovery is unavailable. <button className="link" onClick={feed.reload}>Retry YouTube</button></p>;
  }
  if (feed.loading && !language && tokens.length === 1) return null;
  return <section className="space-y-4">
    <div className="row justify-between">
      <h2>From YouTube · India</h2>
      <select aria-label="YouTube language preference" className="field sort" value={language} onChange={e => {
        prefer(e.target.value); paginate([""]);
      }}>
        <option value="">All languages</option><option value="hi">हिन्दी</option><option value="en">English</option>
      </select>
    </div>
    <Feedback resource={feed} />
    {feed.data?.unavailable ? <button className="btn secondary" onClick={feed.reload}>Retry YouTube</button> :
      feed.data && <VideoGrid videos={feed.data.items} empty="No matching public YouTube videos." />}
    <div className="row">
      {tokens.length > 1 && <button className="btn secondary" onClick={() => paginate(tokens.slice(0,-1))}>Previous on YouTube</button>}
      {feed.data?.next && <button className="btn secondary" onClick={() => paginate([...tokens,feed.data.next])}>More from YouTube</button>}
    </div>
  </section>;
}

export function Original({ id }) {
  const item = originals.find(entry => entry._id === id);
  const [error, failed] = useState(false);
  if (!item) return <p role="alert">This lesson is unavailable.</p>;
  return <article className="space-y-5 mx-auto max-w-5xl">
    <p className="eyebrow">StreamSphere Originals · Motion Lab</p>
    <h1>{item.title}</h1>
    <video className="aspect-video w-full rounded-xl bg-black" controls playsInline preload="auto"
      aria-label={item.title} aria-describedby="lesson-note" src={item.videoFile} poster={item.thumbnail} onError={() => failed(true)} />
    {error && <p className="problem" role="alert">Video unavailable. <button className="link" onClick={() => location.reload()}>Reload</button></p>}
    <p id="lesson-note">{item.description} <span className="muted">Silent visual demonstration.</span></p>
    <h2>More from Motion Lab</h2>
    <VideoGrid videos={originals.filter(row => row !== item).slice(0,4)} />
  </article>;
}

export function YouTubeWatch() {
  const { videoId } = useParams();
  const [attempt, retry] = useState(0);
  const data = useResource("/discovery/youtube?id=" + encodeURIComponent(videoId));
  const video = data.data?.items?.[0];
  if (!data.data) return <Feedback resource={data} />;
  if (!video) return <div className="panel space-y-4"><p role="alert">This YouTube video is unavailable.</p>
    <button className="btn secondary" onClick={data.reload}>Retry</button> <Link className="link" to="/">Find another video</Link></div>;
  return <article className="space-y-4 mx-auto max-w-5xl">
    <h1>{video.title}</h1>
    <iframe key={video._id + ":" + attempt} className="aspect-video w-full min-h-[200px] rounded-xl" title={video.title} allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen"
      src={"https://www.youtube-nocookie.com/embed/" + video._id + "?playsinline=1"} />
    <p>{video.channelTitle} · <a className="link" href={"https://www.youtube.com/watch?v=" + video._id}>Watch on YouTube</a></p>
    <div className="row"><button className="btn secondary" onClick={() => retry(value => value + 1)}>Reload player</button>
      <Link className="link" to="/">Find another video</Link></div>
    <p className="muted">YouTube adjusts playback quality to your connection. If the player is restricted, open the video on YouTube.</p>
  </article>;
}

export function ContinueShelf() {
  const progress = useResource("/continue-watching?limit=4");
  if (!progress.data?.items?.length) return null;
  return <section className="space-y-4">
    <div className="row justify-between"><h2>Continue watching</h2><Link className="link" to="/continue-watching">View all</Link></div>
    <VideoGrid videos={progress.data.items} />
  </section>;
}
