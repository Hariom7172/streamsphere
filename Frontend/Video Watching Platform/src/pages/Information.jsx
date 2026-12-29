import { Link } from "react-router-dom";
import { pages, contact } from "../services/pages";

export default function Information({ slug }) {
  const [title, ...paragraphs] = pages[slug];
  return <article className="panel space-y-5 max-w-3xl mx-auto leading-7">
    <p className="eyebrow">StreamSphere · Information</p>
    <h1>{title}{slug === "refunds" ? " (draft)" : ""}</h1>
    {paragraphs.map(text => <p key={text}>{text}</p>)}
    {["privacy","terms"].includes(slug) && <div className="row">
      <a className="link" href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>
      <a className="link" href="https://policies.google.com/privacy">Google Privacy Policy</a>
    </div>}
    <p>Operator contact · <a className="link" href={"mailto:" + contact}>{contact}</a></p>
    <div className="row"><Link to="/" className="btn secondary">Back to home</Link>
      <Link className="link" to="/reports">My reports</Link><Link className="link" to="/appeal">Suspension appeal</Link>
    </div>
  </article>;
}
