import { useState } from "react";
import { originals } from "../services/catalog";
import VideoGrid from "../components/VideoGrid";

export function Original({ id, onPlay, actions }) {
  const item = originals.find(entry => entry._id === id);
  const [error, failed] = useState(false);
  if (!item) return <p role="alert">This lesson is unavailable.</p>;
  return <article className="space-y-5 mx-auto max-w-5xl">
    <p className="eyebrow">StreamSphere Originals · Motion Lab</p>
    <h1>{item.title}</h1>
    <video className="aspect-video w-full rounded-xl bg-black" controls playsInline preload="auto" onPlaying={onPlay}
      aria-label={item.title} aria-describedby="lesson-note" src={item.videoFile} poster={item.thumbnail} onError={() => failed(true)} />
    {error && <p className="problem" role="alert">Video unavailable. <button className="link" onClick={() => location.reload()}>Reload</button></p>}
    {actions}
    <p id="lesson-note">{item.description} <span className="muted">Silent visual demonstration.</span></p>
    <h2>More from Motion Lab</h2>
    <VideoGrid videos={originals.filter(row => row !== item).slice(0,4)} />
  </article>;
}
