import { useState } from "react";
import { Bookmark, BookmarkCheck, LockKeyhole } from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { CoverPicker } from "./ViewerChannel";

export function ViewerAccount({ register = false }) {
  const { user, request, loading } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cover, setCover] = useState(null);
  const [avatar, setAvatar] = useState(null);
  const [avatarReading, setAvatarReading] = useState(false);
  const [reading, setReading] = useState(false);
  const back = /^\/(?:plans|explore|subscriptions|studio|playlists|liked-videos|channel|history|watch-later|youtube\/[\w-]{11}|watch\/original-[a-z]+)$/.test(state?.from) ? state.from : "/";
  if (user) return <Navigate replace to={back} />;
  const action = register ? "Register" : "Login";
  async function submit(event) {
    event.preventDefault();
    if (busy || reading || avatarReading) return;
    const form = new FormData(event.currentTarget);
    const username = form.get("username").trim();
    const password = form.get("password");
    if (register && form.get("confirm") !== password) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      const channelName = form.get("channelName")?.trim();
      const creator = register && (cover || avatar || channelName);
      await request({ username, password, action: register ? "register" : "login",
        ...(creator && { channelName, avatar: avatar || undefined, coverImage: cover || undefined }) });
      if (register) navigate("/login", { replace: true, state: { from: creator && back === "/" ? "/channel" : back, created: username } });
      else navigate(back, { replace: true });
    } catch (err) {
      setError(err.message || "Could not connect. Please try again.");
    } finally { setBusy(false); }
  }
  return <section className={"auth-panel panel mx-auto space-y-5 " + (register ? "max-w-3xl" : "max-w-md")}>
    <div className="row"><LockKeyhole size={24} /><h1>{action}</h1></div>
    <p className="muted">{register ? "Save videos across devices. Add a cover now or set up your channel after login." : "Sign in to your library and channel."}</p>
    {!register && state?.created && <p role="status">Account created. Log in to continue.</p>}
    <form className="grid gap-4" onSubmit={submit}>
      {register && <CoverPicker value={cover} onChange={setCover} onReading={setReading} disabled={busy} />}
      {register && <CoverPicker avatar value={avatar} onChange={setAvatar} onReading={setAvatarReading} disabled={busy} />}
      <div className={register ? "grid gap-4 sm:grid-cols-2" : "grid gap-4"}>
      <label>Username<input className="field" name="username" required minLength={3} maxLength={32} autoComplete="username"
        defaultValue={register ? "" : state?.created} autoCapitalize="none" spellCheck={false} /></label>
      {register && <label>Channel name <span className="muted">(optional)</span><input className="field" name="channelName" maxLength={60} placeholder="Defaults to your username" /></label>}
      <label>Password<input className="field" name="password" type="password" required minLength={12} maxLength={128}
        autoComplete={register ? "new-password" : "current-password"} /></label>
      {register && <label>Confirm password<input className="field" name="confirm" type="password" required autoComplete="new-password" /></label>}
      </div>
      {register && <div className="muted space-y-1"><p>Use 12–128 characters. Password recovery is not available yet.</p>
        <p>Your channel stays private until you publish it from My Channel.</p></div>}
      {error && <p role="alert" className="problem">{error}</p>}
      <button className="btn" type="submit" disabled={busy || loading || reading || avatarReading}>{busy ? "Please wait…" : reading ? "Preparing cover…" : action}</button>
    </form>

  </section>;
}

export function SaveVideo({ id }) {
  const { user, later, update } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const saved = later.includes(id);
  return <button className="btn secondary" disabled={busy} aria-pressed={saved} onClick={async () => {
    setBusy(true);
    await update(saved ? "remove" : "save", id);
    setBusy(false);
  }}>{saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}{saved ? "Remove from Watch Later" : "Watch Later"}</button>;
}
