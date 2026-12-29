import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useResource, useAction } from "../hooks/useResource";
import { Feedback, Pager, ActionError } from "../components/common/Feedback";
import VideoGrid from "../components/VideoGrid";
import api from "../services/api";

function PlaylistForm({ playlist, onSave }) {
  const action = useAction();
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    action.run(async () => {
      const { data } = playlist ? await api.patch("/playlists/" + playlist._id, values)
        : await api.post("/playlists", values);
      form.reset();
      onSave(data.data);
    });
  }
  return <form onSubmit={submit} className="row">
    <input name="title" className="field flex-1 basis-48" required maxLength={100}
      aria-label="Playlist title" placeholder="Playlist title" defaultValue={playlist?.title} />
    <input name="description" className="field flex-1 basis-56" maxLength={500}
      aria-label="Playlist description" placeholder="Description (optional)" defaultValue={playlist?.description} />
    <button className="btn" disabled={action.pending}>{playlist ? "Save changes" : "Create playlist"}</button>
    <ActionError action={action} />
  </form>;
}

export function Playlists({ videoId }) {
  const [page, setPage] = useState(1);
  const [saved, setSaved] = useState("");
  const lists = useResource("/playlists?page=" + page);
  const action = useAction();
  function saveTo(list) {
    action.run(async () => {
      await api.put("/playlists/" + list._id + "/videos/" + videoId);
      setSaved(list.title);
    });
  }
  return <section className="space-y-4">
    {videoId ? <h2>Save to playlist</h2> : <h1>Private playlists</h1>}
    <PlaylistForm onSave={list => {
      if (videoId) saveTo(list);
      setPage(1);
      lists.reload();
    }} />
    <Feedback resource={lists} />
    <ActionError action={action} />
    {saved && <p role="status">Saved to {saved}</p>}
    {lists.data?.items.length === 0 && <p className="muted">Create a playlist to save videos.</p>}
    {lists.data?.items.map(list => <div key={list._id} className="panel row justify-between">
      <div><Link className="link" to={"/playlists/" + list._id}>{list.title}</Link>
        <p className="muted">{list.description}</p></div>
      {videoId && <button className="btn secondary" disabled={action.pending} onClick={() => saveTo(list)}>Save here</button>}
    </div>)}
    <Pager data={lists.data} onPage={setPage} />
  </section>;
}

export function Playlist() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const url = "/playlists/" + id;
  const list = useResource(url + "?" + new URLSearchParams({ page: params.get("page") || "1" }));
  const action = useAction();
  if (!list.data) return <Feedback resource={list} />;
  return <section className="space-y-6">
    <div className="row justify-between">
      <h1>{list.data.title}</h1>
      <button className="btn danger" disabled={action.pending} onClick={() => {
        if (window.confirm("Delete this playlist?")) action.run(async () => {
          await api.delete(url);
          navigate("/playlists", { replace: true });
        });
      }}>Delete playlist</button>
    </div>
    <PlaylistForm playlist={list.data} onSave={list.reload} />
    <ActionError action={action} />
    <VideoGrid videos={list.data.videos} empty="Use Save on a video to add it here." actions={video =>
      <button className="btn secondary" disabled={action.pending} onClick={() => action.run(async () => {
        await api.delete(url + "/videos/" + video._id);
        if (list.data.page > 1 && list.data.videos.length === 1 && !list.data.hasNextPage) {
          setParams({ page: list.data.page - 1 }, { replace: true });
        } else list.reload();
      })}>Remove</button>} />
    <Pager data={list.data} onPage={page => setParams({ page })} />
  </section>;
}
