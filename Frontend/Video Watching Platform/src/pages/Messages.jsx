import { ReportButton } from "./Moderation";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useResource, useAction } from "../hooks/useResource";
import { Feedback, ActionError, Pager } from "../components/common/Feedback";
import api from "../services/api";

export default function Messages({ videoId }) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [content, setContent] = useState("");
  const base = videoId ? "/comments" : "/tweets";
  const feed = useResource(base + "?page=" + page + (videoId ? "&videoId=" + videoId : ""));
  const action = useAction();
  const label = videoId ? "comment" : "tweet";
  function reset() {
    setEditing(null);
    setContent("");
  }
  function save(e) {
    e.preventDefault();
    action.run(async () => {
      if (editing) await api.patch(base + "/" + editing, { content });
      else await api.post(base, { content, videoId });
      if (!editing) setPage(1);
      reset();
      feed.reload();
    });
  }
  function remove(id) {
    if (!window.confirm("Delete this " + label + "?")) return;
    action.run(async () => {
      await api.delete(base + "/" + id);
      if (editing === id) reset();
      if (feed.data.items.length === 1 && page > 1) setPage(page - 1);
      feed.reload();
    });
  }
  return <section className="space-y-4">
    {videoId ? <h2>Comments</h2> : <h1>Tweets</h1>}
    {user ? <form onSubmit={save} className="space-y-3">
      <textarea id="message" aria-label={label} className="field" value={content} required
        placeholder={videoId ? "Add a comment" : "Share an update"} maxLength={videoId ? 2000 : 500}
        onChange={e => setContent(e.target.value)} />
      <div className="row">
        <button className="btn" disabled={action.pending || !content.trim()}>{editing ? "Save changes" : "Post " + label}</button>
        {editing && <button type="button" className="btn secondary" onClick={reset}>Cancel</button>}
      </div>
    </form> : <Link className="link" to="/login">Log in to post a {label}</Link>}
    <ActionError action={action} />
    <Feedback resource={feed} />
    {feed.data?.items.length === 0 && <p className="muted">No {label}s yet.</p>}
    {feed.data?.items.map(item => <article key={item._id} className="panel space-y-3">
      <div className="row">
        {item.owner && <Link className="link" to={"/channel/" + encodeURIComponent(item.owner.username)}>@{item.owner.username}</Link>}
        <time className="muted" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
      </div>
      <p className="whitespace-pre-wrap">{item.content}</p>
      <div className="row">
        {user ? <button className="btn secondary" aria-pressed={item.liked} disabled={action.pending} onClick={() => action.run(async () => {
          await api[item.liked ? "delete" : "put"]("/likes" + base + "/" + item._id);
          feed.reload();
        })}>{item.liked ? "Unlike" : "Like"} {label} · {item.likes}</button> : <span className="muted">{item.likes} likes</span>}
        {user && videoId && item.owner?._id !== user._id && <ReportButton type="comment" id={item._id} />}
      </div>
      {user && item.owner?._id === user._id && <div className="row">
        <button className="btn secondary" onClick={() => {
          setEditing(item._id);
          setContent(item.content);
          document.getElementById("message").focus();
        }}>Edit</button>
        <button className="btn danger" disabled={action.pending} onClick={() => remove(item._id)}>Delete</button>
      </div>}
    </article>)}
    <Pager data={feed.data} onPage={setPage} />
  </section>;
}
