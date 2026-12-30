import { useState } from "react";
import { Bookmark, BookmarkCheck, LockKeyhole } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export function ViewerAccount({ register = false }) {
  const { user, request, loading } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const back = /^\/(?:history|watch-later|youtube\/[\w-]{11}|watch\/original-[a-z]+)$/.test(state?.from) ? state.from : "/";
  if (user) return <Navigate replace to={back} />;
  const action = register ? "Register" : "Login";
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = form.get("username").trim();
    const password = form.get("password");
    if (register && form.get("confirm") !== password) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      await request({ username, password, action: register ? "register" : "login" });
      if (register) navigate("/login", { replace: true, state: { from: back, created: username } });
      else navigate(back, { replace: true });
    } catch (err) {
      setError(err.message || "Could not connect. Please try again.");
    } finally { setBusy(false); }
  }
  return <section className="auth-panel panel mx-auto max-w-md space-y-5">
    <div className="row"><LockKeyhole size={24} /><h1>{action}</h1></div>
    <p className="muted">{register ? "Create a free viewer account to save videos across devices. Keep your password safe. Password recovery is not available yet." : "Sign in to your private video library."}</p>
    {!register && state?.created && <p role="status">Account created. Log in to continue.</p>}
    <form className="grid gap-4" onSubmit={submit}>
      <label>Username<input className="field" name="username" required minLength={3} maxLength={32} autoComplete="username"
        defaultValue={register ? "" : state?.created} autoCapitalize="none" spellCheck={false} /></label>
      <label>Password<input className="field" name="password" type="password" required minLength={12} maxLength={128}
        autoComplete={register ? "new-password" : "current-password"} /></label>
      {register && <><span className="muted">Use at least 12 characters.</span>
        <label>Confirm password<input className="field" name="confirm" type="password" required autoComplete="new-password" /></label></>}
      {error && <p role="alert" className="problem">{error}</p>}
      <button className="btn" type="submit" disabled={busy || loading}>{busy ? "Please wait…" : action}</button>
    </form>
    <p>{register ? "Already registered? " : "New here? "}
      <Link className="link" state={{ from: back }} to={register ? "/login" : "/register"}>{register ? "Login" : "Register"}</Link>
    </p>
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
