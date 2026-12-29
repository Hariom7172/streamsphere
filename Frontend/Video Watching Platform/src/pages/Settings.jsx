import PaymentSandbox from "../components/PaymentSandbox";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useAction } from "../hooks/useResource";
import { ActionError } from "../components/common/Feedback";
import { withSessionLock } from "../services/session";
import { toast } from "../services/toast";
import api from "../services/api";

import ProfilePicture from "../components/ProfilePicture";

export default function Settings() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const account = useAction();
  const password = useAction();
  const [error, setError] = useState("");
  function save(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    account.run(async () => {
      const { data } = await api.patch("/users/update-account-details", values);
      login(data.data);
      toast("Profile saved");
    });
  }
  function changePassword(e) {
    e.preventDefault();
    const { oldPassword, newPassword, confirm } = Object.fromEntries(new FormData(e.currentTarget));
    if (newPassword !== confirm) return setError("Passwords must match.");
    if (new TextEncoder().encode(newPassword).length > 72) return setError("Use at most 72 bytes.");
    setError("");
    password.run(async () => {
      await withSessionLock(() => api.post("/users/change-password", { oldPassword, newPassword }, { retried: true }));
      login(null);
      navigate("/login", { replace: true });
      toast("Password changed. Log in again.");
    });
  }
  return <section className="mx-auto max-w-4xl space-y-6">
    <h1>Account settings</h1>
    <form className="panel space-y-4" onSubmit={save}>
      <h2>Profile · @{user.username}</h2>
      <label className="block">Full name<input className="field" name="fullname" required maxLength={100} defaultValue={user.fullname} /></label>
      <label className="block">Email<input type="email" className="field" name="email" required maxLength={254} defaultValue={user.email} /></label>
      <ActionError action={account} />
      <button className="btn" disabled={account.pending}>{account.pending ? "Saving…" : "Save profile"}</button>
    </form>
    <div className="grid gap-4 md:grid-cols-2">
      <ProfilePicture name="avatar" label="Avatar" endpoint="update-avatar" />
      <ProfilePicture name="coverImage" label="Cover image" endpoint="update-cover-image" />
    </div>
    <form className="panel space-y-4" onSubmit={changePassword}>
      <h2>Change password</h2>
      <p className="muted">Changing your password signs you out on all tabs.</p>
      {[["oldPassword","Current password"],["newPassword","New password"],["confirm","Confirm new password"]].map(([name,label]) =>
        <label className="block" key={name}>{label}<input className="field" type="password" name={name}
          autoComplete={name === "oldPassword" ? "current-password" : "new-password"} required minLength={6} /></label>)}
      {error && <p className="problem" role="alert">{error}</p>}
      <ActionError action={password} />
      <button disabled={password.pending} className="btn">{password.pending ? "Changing…" : "Change password"}</button>
    </form>
    <PaymentSandbox />
  </section>;
}
