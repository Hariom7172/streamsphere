import { useMembership } from "../../context/useMembership";
import MembershipLink from "../MembershipLink";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search, Moon, Sun, Menu, Bell, Plus, LogOut } from "lucide-react";
import { useAuth } from "../../context/useAuth";
import { useAction, useResource } from "../../hooks/useResource";
import Avatar from "../Avatar";
import { ActionError } from "./Feedback";

function SearchBox({ initial }) {
  const [term, update] = useState(initial);
  const [suggest, setSuggest] = useState("");
  const [open, show] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const timer = setTimeout(() => setSuggest(term.trim()), 320);
    return () => clearTimeout(timer);
  }, [term]);
  const matches = useResource(open && suggest.length >= 2 && suggest === term.trim()
    ? "/videos?limit=5&query=" + encodeURIComponent(suggest) : null);
  return <form role="search" className="search" onSubmit={e => {
    e.preventDefault();
    show(false);
    navigate("/explore?query=" + encodeURIComponent(term.trim()));
  }} onKeyDown={e => { if (e.key === "Escape") show(false); }}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) show(false); }}>
    <input type="search" aria-label="Search videos" placeholder="Search videos" maxLength={100}
      value={term} onFocus={() => show(true)} onChange={e => { update(e.target.value); show(true); }} />
    <button aria-label="Submit search" className="icon"><Search size={19} /></button>
    {open && !!matches.data?.videos.length && <div className="popover">
      {matches.data.videos.map(item => <Link key={item._id} to={"/watch/" + item._id} onClick={() => show(false)}>
        <Search size={15} />{item.title}</Link>)}
    </div>}
  </form>;
}

export default function Navbar({ onMenuClick, menuOpen, collapsed }) {
  const { user, loading, logout } = useAuth();
  const [params] = useSearchParams();
  const membership = useMembership();
  const [open, setOpen] = useState(false);
  const [light, setLight] = useState(document.documentElement.dataset.theme === "light");
  const ref = useRef(null);
  const action = useAction();
  const navigate = useNavigate();
  function toggleTheme() {
    const mode = light ? "dark" : "light";
    document.documentElement.dataset.theme = mode;
    setLight(!light);
    try { localStorage.setItem("streamsphere:theme", mode); } catch { /* Session-only theme. */ }
  }
  const query = params.get("query") || "";
  return <header className="topbar">
    <button aria-label="Toggle navigation" className="icon" onClick={onMenuClick}
      aria-expanded={matchMedia("(min-width: 1024px)").matches ? !collapsed : menuOpen}><Menu size={21} /></button>
    <Link className="brand" to="/" aria-label="StreamSphere home"><img src="/mark.svg" alt="" /><span>StreamSphere</span></Link>
    <SearchBox key={query} initial={query} />
    <button className="icon" onClick={toggleTheme} aria-label={light ? "Dark theme" : "Light theme"}>
      {light ? <Moon size={19} /> : <Sun size={19} />}
    </button>
    {user && <Link className="btn create" to="/upload"><Plus size={17} />Create</Link>}
    {user && <Link className="icon bell" aria-label="Open notifications" to="/notifications"><Bell size={20} /></Link>}
    {!loading && (user ? <div className="relative" onKeyDown={e => {
      if (e.key === "Escape") { setOpen(false); ref.current.focus(); }
    }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button className="icon" ref={ref} aria-expanded={open} aria-label={"Account for " + user.username}
        onClick={() => { if (!open && !membership.data) membership.refresh(); setOpen(!open); }}><Avatar src={user.avatar} /></button>
      {open && <div className="popover account" onClick={e => { if (e.target.closest("a")) setOpen(false); }}>
        <p className="muted p-3">@{user.username}</p>
        <Link to="/channel">My channel</Link><Link to="/settings">Account settings</Link>
        <MembershipLink /><Link to="/studio">Creator Studio</Link><Link to="/notifications">Notifications</Link>
        <Link to="/login">Switch account</Link>
        <button disabled={action.pending} onClick={() => action.run(async () => {
          await logout(); navigate("/login", { replace: true });
        })}><LogOut size={17} />Logout</button>
        <ActionError action={action} />
      </div>}
    </div> : <div className="auth-links"><Link className="btn secondary" to="/login">Login</Link><Link className="btn" to="/register">Register</Link></div>)}
  </header>;
}
