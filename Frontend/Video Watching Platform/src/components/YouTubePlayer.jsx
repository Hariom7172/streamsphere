import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

export default function YouTubePlayer({ video, onPlay, actions }) {
  const [attempt, retry] = useState(0);
  const frame = useRef(null);
  const observing = Boolean(onPlay);
  useEffect(() => {
    if (!observing) return;
    const player = frame.current;
    const origin = "https://www.youtube-nocookie.com";
    function subscribe() {
      const send = data => player.contentWindow?.postMessage(JSON.stringify(data), origin);
      send({ event: "listening", id: video._id });
      send({ event: "command", func: "addEventListener", args: ["onStateChange"] });
    }
    function playback(event) {
      if (event.origin !== origin || event.source !== player.contentWindow) return;
      let data;
      try { data = JSON.parse(event.data); } catch { return; }
      if ((data?.event === "onStateChange" && data.info === 1) ||
          (data?.event === "infoDelivery" && data.info?.playerState === 1)) onPlay();
    }
    window.addEventListener("message", playback);
    player.addEventListener("load", subscribe);
    subscribe();
    return () => {
      player.removeEventListener("load", subscribe);
      window.removeEventListener("message", playback);
    };
  }, [attempt, observing, onPlay, video._id]);
  return <article className="space-y-4 mx-auto max-w-5xl">
    <h1>{video.title}</h1>
    <iframe ref={frame} key={video._id + ":" + attempt} className="aspect-video w-full min-h-[200px] rounded-xl" title={video.title} allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen"
      src={"https://www.youtube-nocookie.com/embed/" + video._id + "?playsinline=1" +
        (observing ? "&enablejsapi=1&origin=" + encodeURIComponent(window.location.origin) : "")} />
    {actions}
    <p>{video.channelTitle} · <a className="link" href={"https://www.youtube.com/watch?v=" + video._id}>Watch on YouTube</a></p>
    <div className="row"><button className="btn secondary" onClick={() => retry(value => value + 1)}>Reload player</button>
      <Link className="link" to="/">Find another video</Link></div>
    <p className="muted">YouTube adjusts playback quality to your connection. If the player is restricted, open the video on YouTube.</p>
  </article>;
}
