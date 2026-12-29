import { categories } from "../services/categories";
import { toast } from "../services/toast";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useResource, useAction } from "../hooks/useResource";
import { Feedback, ActionError } from "../components/common/Feedback";
import api from "../services/api";

export default function VideoEditor() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const video = useResource(id ? "/videos/" + id : null);
  const action = useAction();
  const [progress, setProgress] = useState(0);
  const [fileError, setFileError] = useState("");
  const [draft, setDraft] = useState(null);
  if (id && !video.data) return <Feedback resource={video} />;
  if (id && video.data.owner?._id !== user._id) return <p role="alert">Only the uploader can edit this video.</p>;
  const item = video.data;
  if (item?.takenDown) return <Link to="/reports" className="link">Review takedown and appeal</Link>;
  const tags = draft ?? item?.tags?.join(", ") ?? "";
  const entered = tags.split(",").map(tag => tag.trim()).filter(Boolean);
  const tagError = entered.length > 10 ? "Use at most 10 tags" :
    entered.some(tag => tag.length > 40) ? "Keep each tag within 40 characters" : "";
  function submit(e) {
    e.preventDefault();
    if (tagError) return;
    const form = new FormData(e.currentTarget);
    if (!id && (form.get("videoFile").size > 100 * 1024 ** 2 || form.get("thumbnail").size > 5 * 1024 ** 2)) {
      return setFileError("Choose a video up to 100 MB and a thumbnail up to 5 MB.");
    }
    setFileError("");
    setProgress(0);
    action.run(async () => {
      if (id) await api.patch("/videos/" + id, Object.fromEntries(form));
      else await api.post("/videos", form, {
        timeout: 300000,
        onUploadProgress: e => setProgress(Math.round((e.progress || 0) * 100)),
      });
      toast(id ? "Video updated" : "Upload complete");
      navigate("/videos", { replace: true });
    });
  }
  return <div className="mx-auto max-w-2xl space-y-6">
    <h1>{id ? "Edit video" : "Upload video"}</h1>
    <form className="panel grid gap-5" onSubmit={submit}>
      {!id && <>
        <label>Video (MP4 or WebM, up to 100 MB)
          <input type="file" className="field" name="videoFile" accept="video/mp4,video/webm" required />
        </label>
        <label>Thumbnail (JPEG, PNG or WebP, up to 5 MB)
          <input type="file" className="field" name="thumbnail" accept="image/jpeg,image/png,image/webp" required />
        </label>
      </>}
      <label>Title<input name="title" className="field" maxLength={150} required defaultValue={item?.title} /></label>
      <label>Description<textarea name="description" className="field" maxLength={5000} defaultValue={item?.description} /></label>
      <label>Category<input className="field" name="category" list="video-categories" maxLength={50} defaultValue={item?.category || "General"} />
        <datalist id="video-categories">{categories.slice(1).map(label => <option key={label} value={label} />)}</datalist></label>
      <label>Tags (comma separated)<input className="field" name="tags" maxLength={500} value={tags}
        aria-invalid={Boolean(tagError)} aria-describedby="tag-count" onChange={e => setDraft(e.target.value)} /></label>
      <p id="tag-count" aria-live="polite" className={tagError ? "problem" : "muted"}>{entered.length}/10 tags {tagError}</p>
      <label>Visibility<select className="field" name="isPublished" defaultValue={item?.isPublished === false ? "false" : "true"}>
        <option value="true">Published</option><option value="false">Hidden from other users in StreamSphere</option>
      </select></label>
      <p className="muted">New uploads use access-checked delivery. Previously shared links to legacy public media may remain accessible.</p>
      {fileError && <p role="alert" className="problem">{fileError}</p>}
      <ActionError action={action} />
      {action.pending && !id && <p role="status">{progress === 100 ? "Processing upload…" : "Uploading " + progress + "%"}</p>}
      <div className="row">
        <button disabled={action.pending || Boolean(tagError)} className="btn">{id ? "Save changes" : "Upload video"}</button>
        <Link className="link" to="/videos">Cancel</Link>
      </div>
    </form>
    {id && item.source === "upload" && <form className="panel grid gap-4" onSubmit={e => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      if (!window.confirm("Replace this video and clear its existing captions and playback positions?")) return;
      action.run(async () => {
        await api.patch("/videos/" + id + "/media", data, { timeout: 300000 });
        toast("Media replaced");
        video.reload();
      });
    }}>
      <h2>Replace media</h2>
      <label>New video<input type="file" className="field" name="videoFile" accept="video/mp4,video/webm" required /></label>
      <label>New thumbnail<input type="file" className="field" name="thumbnail" accept="image/jpeg,image/png,image/webp" required /></label>
      <button className="btn secondary" disabled={action.pending}>Replace media</button>
    </form>}
    {id && item.source !== "youtube" && <Captions id={id} initial={Boolean(item.captions)} />}
  </div>;
}

function Captions({ id, initial }) {
  const [available, setAvailable] = useState(initial);
  const action = useAction();
  const path = "/videos/" + id + "/captions";
  return <form className="panel space-y-4" onSubmit={e => {
    e.preventDefault();
    const form = e.currentTarget;
    const file = form.elements.captions.files[0];
    action.run(async () => {
      await api.put(path, file, { headers: { "Content-Type": "text/vtt" } });
      form.reset();
      setAvailable(true);
      toast("Captions updated");
    });
  }}>
    <h2>Captions</h2>
    <label className="block">WebVTT file · up to 256 KiB
      <input className="field" type="file" name="captions" accept=".vtt,text/vtt" required />
    </label>
    <ActionError action={action} />
    <div className="row">
      <button disabled={action.pending} className="btn">{available ? "Replace captions" : "Add captions"}</button>
      {available && <button className="btn secondary" type="button" disabled={action.pending}
        onClick={() => action.run(async () => { await api.delete(path); setAvailable(false); toast("Captions removed"); })}>
        Remove captions</button>}
    </div>
  </form>;
}
