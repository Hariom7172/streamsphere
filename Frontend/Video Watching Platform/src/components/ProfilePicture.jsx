import Avatar from "./Avatar";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Camera } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useAction } from "../hooks/useResource";
import { ActionError } from "./common/Feedback";
import { toast } from "../services/toast";
import api from "../services/api";

export default function ProfilePicture({ name, label, endpoint, banner = false }) {
  const { user, login } = useAuth();
  const action = useAction();
  const input = useRef(null);
  const [preview, setPreview] = useState("");
  const [invalid, setInvalid] = useState("");
  const [failed, setFailed] = useState("");
  const url = preview || user[name];
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  function reset() {
    input.current.value = "";
    setPreview("");
    setInvalid("");
  }
  function select(e) {
    const file = e.target.files[0];
    setPreview("");
    setInvalid("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 5242880) {
      setInvalid("Choose a JPEG, PNG or WebP image up to 5 MB.");
      return;
    }
    setPreview(URL.createObjectURL(file));
  }
  function submit(e) {
    e.preventDefault();
    if (!preview || invalid || failed === preview) return;
    const form = new FormData(e.currentTarget);
    action.run(async () => {
      const { data } = await api.patch("/users/" + endpoint, form);
      reset();
      login(data.data);
      toast(label + " updated");
    });
  }
  const chooser = <input ref={input} className={banner ? "hidden" : "field"} name={name}
    type="file" accept="image/png,image/jpeg,image/webp" onChange={select} disabled={action.pending} />;
  return <form className={banner ? "studio-cover" : "panel space-y-4"} onSubmit={submit} aria-label={"Edit " + label.toLowerCase()}>
    {!banner && <h2>{label}</h2>}
    <div className={banner ? "cover-frame" : undefined}>
      {url && url !== failed ? <img alt={label + " preview"} src={url}
        onError={() => setFailed(url)} className={banner ? "cover-photo" :
          "h-24 object-cover " + (name === "avatar" ? "w-24 rounded-full" : "w-full rounded-xl")} /> :
        name === "avatar" ? <Avatar size={90} /> : <div className="flex items-center gap-3"><ImagePlus size={26} /><span>{url ? "Cover unavailable" : "Add a channel cover"}</span></div>}
    </div>
    <div className={banner ? "p-4 sm:p-5 space-y-3" : "space-y-3"}>
      {banner ? <div className="row justify-between">
        <div><h2>Cover image</h2><p className="muted">Shown on your channel · JPEG, PNG or WebP · up to 5 MB</p></div>
        {chooser}
        <button type="button" disabled={action.pending} className="btn secondary" onClick={() => input.current.click()}>
          <Camera size={17} />{user[name] ? "Change cover image" : "Add cover image"}</button>
      </div> : <label className="block">New {label.toLowerCase()} (up to 5 MB){chooser}</label>}
      {invalid && <p role="alert" className="problem">{invalid}</p>}
      {preview && failed === preview && <p role="alert" className="problem">This image cannot be previewed. Choose another file.</p>}
      {user[name] && !preview && <button type="button" className="btn danger" disabled={action.pending}
        onClick={() => {
          if (!window.confirm("Remove your " + label.toLowerCase() + "?")) return;
          action.run(async () => {
            const { data } = await api.delete("/users/" + endpoint);
            reset();
            login(data.data);
            toast(label + " removed");
          });
        }}>Remove {label.toLowerCase()}</button>}
      <ActionError action={action} />
      {(!banner || preview) && <div className="row">
        <button className="btn" disabled={!preview || failed === preview || action.pending}>{action.pending ? "Uploading…" : "Update " + label.toLowerCase()}</button>
        {preview && <button className="btn secondary" type="button" disabled={action.pending} onClick={reset}>Discard preview</button>}
      </div>}
    </div>
  </form>;
}
