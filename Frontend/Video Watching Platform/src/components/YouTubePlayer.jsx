import { useState } from "react";
import { Link } from "react-router-dom";

export default function YouTubePlayer({ video }) {
  const [attempt, retry] = useState(0);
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
