import { Film } from "lucide-react";
import { Link } from "react-router-dom";

export default function VideoGrid({ videos, empty = "No videos here yet.", actions }) {
  if (!videos?.length) return <div className="empty panel"><Film size={32} /><p>{empty}</p></div>;
  return <div className="video-grid">
    {videos.map(video => (
      <article className="video-card min-w-0 space-y-2" key={video._id}>
        <Link to={(video.source === "youtube" ? "/youtube/" + (video.youtubeVideoId || video._id) : "/watch/" + video._id)} className="group block">
          <div className="relative overflow-hidden rounded-xl poster">
            <img onError={event => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling.hidden = false; }} src={video.thumbnail} loading="lazy" decoding="async" alt="" className="aspect-video w-full object-cover transition group-hover:scale-105" />
            <div hidden className="aspect-video w-full p-5">Thumbnail unavailable</div>
            {video.duration > 0 && <span className="text-white absolute bottom-2 right-2 rounded bg-black/80 px-1.5 text-xs font-medium tabular-nums">
              {Math.floor(video.duration / 60)}:{String(video.duration % 60).padStart(2, "0")}
            </span>}
            {!!video.position && video.duration > 0 && <progress className="absolute bottom-0 left-0 w-full" aria-label="Playback progress"
              value={Math.min(video.position, video.duration)} max={video.duration} />}
          </div>
          <h3 className="mt-3 font-semibold line-clamp-2 group-hover:underline">{video.title}</h3>
        </Link>
        <div className="row muted">
          {video.owner ? <Link className="row hover:underline" to={"/channel/" + encodeURIComponent(video.owner.username)}>{video.owner.avatar && <img alt="" className="size-7 rounded-full object-cover" loading="lazy" src={video.owner.avatar} />}@{video.owner.username}</Link> : video.channelTitle}
          {video.source === "original" ? <span>Motion Lab · {video.category}</span> : video.source === "youtube" ?
            <span>YouTube{video.category && " · " + video.category}{video.definition && " · " + video.definition.toUpperCase()}</span> : <span>{video.views} views</span>}
          {video.createdAt && <time dateTime={video.createdAt}>{new Date(video.createdAt).toLocaleDateString()}</time>}
          {video.isPublished === false && <span className="problem">{video.takenDown ? "Taken down" : "Hidden from feed"}</span>}
        </div>
        {actions?.(video)}
      </article>
    ))}
  </div>;
}
