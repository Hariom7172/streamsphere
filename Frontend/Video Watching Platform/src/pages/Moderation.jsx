import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Flag } from "lucide-react";
import api from "../services/api";
import { toast } from "../services/toast";
import { useAuth } from "../context/useAuth";
import { useResource, useAction } from "../hooks/useResource";
import { Feedback, Pager, ActionError } from "../components/common/Feedback";

export function ReportButton({ type, id }) {
  const dialog = useRef(null);
  const action = useAction();
  function report(e) {
    e.preventDefault();
    const form = e.currentTarget;
    action.run(async () => {
      await api.post("/reports", { targetType: type, targetId: id, ...Object.fromEntries(new FormData(form)) });
      form.reset();
      dialog.current.close();
      toast("Report received. Track it in My reports.");
    });
  }
  return <>
    <button className="btn secondary" onClick={() => dialog.current.showModal()}><Flag size={15} />Report {type}</button>
    <dialog className="panel" ref={dialog} aria-label={"Report " + type}>
      <form className="grid gap-4" onSubmit={report}>
        <h2>Report {type}</h2>
        <label>Category<select name="category" className="field">
          <option value="spam">Spam</option><option value="abuse">Harassment</option>
          <option value="rights">Rights violation</option><option value="safety">Safety concern</option>
          <option value="other">Other</option>
        </select></label>
        <label>Additional details<textarea name="reason" className="field" maxLength={800} /></label>
        <ActionError action={action} />
        <div className="row">
          <button className="btn" disabled={action.pending}>Submit report</button>
          <button type="button" className="btn secondary" onClick={() => dialog.current.close()}>Cancel</button>
        </div>
      </form>
    </dialog>
  </>;
}

export function Appeal() {
  const action = useAction();
  const [sent, markSent] = useState(false);
  return <section className="panel mx-auto max-w-lg space-y-5">
    <h1>Appeal a suspension</h1>
    {sent ? <p role="status">Appeal sent for review.</p> : <form className="grid gap-4" onSubmit={e => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(e.currentTarget));
      action.run(async () => { await api.post("/appeals/suspension", values); markSent(true); });
    }}>
      <p className="muted">Verify your account to submit one appeal. Your account stays signed out during review.</p>
      <label>Email<input className="field" required name="email" type="email" autoComplete="email" /></label>
      <label>Password<input className="field" required name="password" type="password" autoComplete="current-password" /></label>
      <label>Reason for appeal<textarea required className="field" maxLength={800} name="appeal" /></label>
      <ActionError action={action} />
      <button className="btn" disabled={action.pending}>Send appeal</button>
    </form>}
    <Link className="link" to="/login">Return to login</Link>
  </section>;
}

function Case({ row, admin, reload }) {
  const action = useAction();
  const decisions = { open: ["dismiss", "restrict"], appealed: ["restore", "uphold"], actioned: ["restore"], upheld: ["restore"] };
  const choices = row.pending ? [row.pending] : decisions[row.status];
  const canRespond = admin ? choices : row.mine && row.status === "actioned";
  function send(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    action.run(async () => {
      if (admin) await api.patch("/admin/reports/" + row._id, values);
      else await api.post("/reports/" + row._id + "/appeal", values);
      toast(admin ? "Decision recorded" : "Appeal received");
      reload();
    });
  }
  return <article className="panel space-y-3">
    <p className="eyebrow">{row.status} · {row.category}</p>
    <h2>{row.mine ? "Your " : "Reported "}{row.targetType}</h2>
    <p className="muted">{new Date(row.createdAt).toLocaleString()} · {row.targetId}</p>
    {admin && <>
      <p>{row.evidence}</p><p>Report details · {row.reason || "None"}</p>
      {row.targetType === "video" && <Link className="link" to={"/watch/" + row.targetId}>View published video</Link>}
      {row.appeal && <p>Appeal · {row.appeal}</p>}
      <details><summary>Decision history ({row.history.length})</summary>
        {row.history.map(event => <p key={event._id}>{new Date(event.at).toLocaleString()} · {event.actor} · {event.action} {event.note}</p>)}
      </details>
    </>}
    {canRespond && <form className="space-y-3" onSubmit={send}>
      {admin && <label>Decision<select className="field" name="action">
        {choices.map(value => <option key={value} value={value}>{value === "restrict" ?
          row.targetType === "user" ? "Suspend account" : "Take down content" : value}</option>)}
      </select></label>}
      <label>{admin ? "Decision note" : "Reason for appeal"}
        <textarea required className="field" maxLength={admin ? 500 : 800} name={admin ? "note" : "appeal"} /></label>
      <ActionError action={action} />
      <button className="btn" disabled={action.pending}>{admin ? "Confirm decision" : "Send appeal"}</button>
    </form>}
  </article>;
}

export function Reports({ admin = false }) {
  const { user } = useAuth();
  const [status, filter] = useState("");
  const [page, setPage] = useState(1);
  const allowed = !admin || user.role === "admin";
  const list = useResource(allowed ? (admin ? "/admin" : "") + "/reports?page=" + page + "&status=" + status : null);
  if (!allowed) return <p role="alert">Administrator access required.</p>;
  return <section className="mx-auto max-w-3xl space-y-5">
    <h1>{admin ? "Review queue" : "My reports & appeals"}</h1>
    {admin && <label>Status<select className="field" value={status} onChange={e => { filter(e.target.value); setPage(1); }}>
      <option value="">All</option>
      {["open", "appealed", "actioned", "dismissed", "upheld", "restored"].map(s => <option key={s}>{s}</option>)}
    </select></label>}
    <Feedback resource={list} />
    {list.data?.items.length === 0 && <p className="panel muted">No reports here.</p>}
    {list.data?.items.map(row => <Case row={row} key={row._id} admin={admin} reload={list.reload} />)}
    <Pager data={list.data} onPage={setPage} />
  </section>;
}
