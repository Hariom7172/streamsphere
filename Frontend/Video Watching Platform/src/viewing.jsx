import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Bookmark, CircleUserRound, Clock, Home, Info, LogIn, Mail, Menu, Moon, Play, Search, Sun, UserPlus, X } from "lucide-react";
import mark from "../public/mark.svg";
import VideoGrid from "./components/VideoGrid";
import YouTubePlayer from "./components/YouTubePlayer";
import Sidebar from "./components/common/Sidebar";
import { SaveVideo, ViewerAccount } from "./components/ViewerAccount";
import { ViewerChannel } from "./components/ViewerChannel";
import { useAuth } from "./context/useAuth";
import { Original } from "./pages/Original";
import { originals } from "./services/catalog";
import { contact } from "./services/pages";
import "./index.css";

const info = {
  about: ["About StreamSphere", "Browse public YouTube videos selected for India and explore Motion Lab, our collection of twelve silent visual lessons on motion, sound and geometry."],
  privacy: ["Privacy", "StreamSphere uses YouTube API Services. Search runs in your browser. We save no guest watch history. Viewer accounts use a username, a salted password hash, session records and private lists of up to 100 saved and 100 recent video IDs in Vercel storage. The sign-in cookie lasts up to seven days. Clear your history or remove saved videos from your library. Contact us for account deletion. Vercel processes requests including IP address, category and video links. Loading thumbnails and the embedded player sends connection and device information to Google. YouTube may use cookies or device storage and process playback activity under its own privacy policy."],
  terms: ["Terms of use", "You can watch for free and share links. YouTube videos belong to their respective owners. By using the YouTube features you agree to be bound by the YouTube Terms of Service. Contact the operator for permission to republish a Motion Lab video."],
  copyright: ["Copyright reporting", "To report a copyright concern, email the link to the lesson, identify the work involved and explain your connection to it. Include a reply address so the operator can follow up."],
  contact: ["Contact", "For support, feedback, accessibility, grievances or business inquiries, email the operator. Include the lesson title for playback issues. Please leave out passwords and other private information."],
};

function useFeed() {
  const [feed, setFeed] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 30000);
    fetch("/api/discover", { credentials: "omit", signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      }).then(data => {
        if (!Array.isArray(data.items) || !data.items.length) throw new Error();
        if (active) setFeed(data.items);
      }).catch(() => { if (active) setFeed([]); }).finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [attempt]);
  const status = !feed ? <p role="status">Loading YouTube videos…</p> : !feed.length ?
    <p role="alert">YouTube is temporarily unavailable. <button className="link" onClick={() => {
      setFeed(null); retry(value => value + 1);
    }}>Retry YouTube</button></p> : null;
  return { items: feed || [], status };
}

const videoKey = video => video.source === "youtube" ? "yt:" + video._id : video._id;
const saveButton = video => <SaveVideo id={videoKey(video)} />;

function Catalog({ motion = false }) {
  const { user } = useAuth();
  const { items, status } = useFeed();
  const topics = ["All", ...new Set([...items, ...originals].map(video => video.category)), "Motion Lab"];
  const [params, setParams] = useSearchParams();
  const selected = params.get("category");
  const active = motion ? "Motion Lab" : topics.includes(selected) ? selected : "All";
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(18);
  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = item => {
    const text = [item.title, item.category, item.channelTitle, item.description].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  };
  const videos = originals.filter(item => (active === "All" || active === "Motion Lab" || item.category === active) && matches(item));
  const youtube = items.filter(item => (active === "All" || item.category === active) && matches(item));
  return <div className="space-y-6">
    <div className="space-y-3">
      <div className="row justify-between">
        <h1>{motion ? "Motion Lab" : "Explore videos"}</h1>
        <div role="search" className="flex items-center gap-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 w-full sm:w-80">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={query} onChange={event => { setLimit(18); setQuery(event.target.value); }}
            className="py-3 w-full min-w-0" aria-label="Search videos" placeholder="Search this collection" />
          {query && <button aria-label="Clear search" onClick={() => setQuery("")} className="icon"><X size={16} /></button>}
        </div>
      </div>
      {!motion && <div className="chips" role="group" aria-label="Browse by category">
        {topics.map(topic => <button className={"btn shrink-0 rounded-full " + (topic === active ? "" : "secondary")}
          key={topic} aria-pressed={topic === active}
          onClick={() => { setLimit(18); setParams(topic === "All" ? {} : { category: topic }); }}>{topic}</button>)}
      </div>}
      {active !== "Motion Lab" && status}
    </div>
    {!!youtube.length && <section className="space-y-4">
      <h2>From YouTube · India</h2>
      <VideoGrid videos={youtube.slice(0, limit)} actions={user && saveButton} />
      {youtube.length > limit && <button className="btn secondary" onClick={() => setLimit(limit + 18)}>More from YouTube</button>}
    </section>}
    {!!videos.length && <section className="space-y-4">
      <div className="row justify-between">
        <h2>Motion Lab · StreamSphere Originals</h2>
        {videos.length === originals.length && <Link className="btn secondary" to="/watch/original-spiral"><Play size={16} />Watch the spiral</Link>}
      </div>
      <VideoGrid videos={videos} actions={user && saveButton} />
    </section>}
    {!videos.length && !youtube.length && <div className="space-y-4">
      {!status && <p role="status">No matching videos. Try another title or topic.</p>}
      <button className="btn" onClick={() => { setLimit(18); setQuery(""); setParams({}); }}>Show all videos</button>
    </div>}
  </div>;
}

function useRecordPlay(id) {
  const { user, update } = useAuth();
  const recorded = useRef("");
  const play = useCallback(() => {
    const key = user?.username + ":" + id;
    if (user && recorded.current !== key) {
      recorded.current = key;
      update("played", id).then(ok => { if (!ok) recorded.current = ""; });
    }
  }, [id, user, update]);
  return user ? play : undefined;
}

function externalCard(id) {
  return { _id: id, source: "youtube", title: "YouTube video · " + id, thumbnail: "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg" };
}

function GuestWatch() {
  const { id } = useParams();
  const key = "yt:" + id;
  const onPlay = useRecordPlay(key);
  const { later, history } = useAuth();
  const { items, status } = useFeed();
  const video = items.find(item => item._id === id) ||
    ((later.includes(key) || history.includes(key)) && externalCard(id));
  if (video) return <YouTubePlayer video={video} onPlay={onPlay} actions={<SaveVideo id={key} />} />;
  return <section className="space-y-4"><h1>Watch on YouTube</h1>
    {status || <p>This video is no longer in the collection.</p>}
    {/^[\w-]{11}$/.test(id) && <a className="link" href={"https://www.youtube.com/watch?v=" + id}>Open on YouTube</a>}
  </section>;
}

function Lesson() {
  const { id } = useParams();
  const onPlay = useRecordPlay(id);
  return <Original key={id} id={id} onPlay={onPlay} actions={<SaveVideo id={id} />} />;
}

function Library({ saved }) {
  const { user, loading, history, later, update } = useAuth();
  const { pathname } = useLocation();
  const { items } = useFeed();
  if (loading) return <p role="status">Checking session…</p>;
  if (!user) return <Navigate replace to="/login" state={{ from: pathname }} />;
  const cards = new Map([...items, ...originals].map(video => [videoKey(video), video]));
  const videos = (saved ? later : history).map(id => cards.get(id) ||
    (id.startsWith("yt:") && externalCard(id.slice(3)))).filter(Boolean);
  return <section className="space-y-5">
    <div className="row justify-between">
      <h1>{saved ? "Watch Later" : "Watch History"}</h1>
      {!saved && !!history.length && <button className="btn secondary" onClick={() => {
        if (window.confirm("Clear your watch history on all devices?")) update("clear-history");
      }}>Clear history</button>}
    </div>
    <VideoGrid videos={videos} actions={saveButton} empty={saved ? "Choose Watch Later on a video to save it here." : "Videos you play while logged in will appear here."} />
  </section>;
}

export default function Viewer() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, loading, update } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const [compact, setCompact] = useState(false);
  const close = useCallback(() => setDrawer(false), []);
  const sections = [
    ["Browse", ["/", Home, "Home"], ["/motion-lab", Play, "Motion Lab"]],
    ...(user ? [["Creator", ["/channel", CircleUserRound, "My Channel"]],
      ["Library", ["/watch-later", Bookmark, "Watch Later"], ["/history", Clock, "Watch History"]]]
      : [["Account", ["/login", LogIn, "Login"], ["/register", UserPlus, "Register"]]]),
    ["Information", ["/about", Info, "About"], ["/contact", Mail, "Contact"]],
  ];
  const [light, setLight] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? "light" : "dark";
  }, [light]);
  useEffect(() => {
    window.scrollTo(0, 0);
    const heading = document.querySelector("main h1");
    document.title = (heading?.textContent || "Watch") + " · StreamSphere";
  }, [pathname]);
  return <div className={"shell viewer" + (compact ? " compact" : "")}>
    <a className="skip" href="#main-content">Skip to content</a>
    <header className="topbar">
      <button className="icon" aria-label="Toggle navigation" onClick={() => {
        if (matchMedia("(min-width: 1024px)").matches) setCompact(!compact);
        else setDrawer(true);
      }}><Menu size={22} /></button>
      <Link to="/" className="brand mr-auto" aria-label="StreamSphere home"><img alt="" src={mark} /><span>StreamSphere</span></Link>
      <button className="icon secondary" aria-label={light ? "Dark theme" : "Light theme"}
        onClick={() => setLight(!light)}>{light ? <Moon size={19} /> : <Sun size={19} />}</button>
      {user ? <>
        <Link className="viewer-profile" to="/channel" aria-label="Open my channel" title="My Channel">
          <CircleUserRound size={22} /><span className="viewer-name truncate max-w-36">@{user.username}</span>
        </Link>
        <button className="btn secondary" onClick={async () => {
          if (await update("logout")) navigate("/", { replace: true });
        }}>Logout</button>
      </> : !loading && <>
        <Link className="btn secondary" to="/login" state={{ from: pathname }}>Login</Link>
        <Link className="btn" to="/register" state={{ from: pathname }}>Register</Link>
      </>}
    </header>
    <Sidebar isOpen={drawer} onClose={close} sections={sections} />
    {user && <nav aria-label="Mobile library" className="viewer-library">
      <Link to="/watch-later"><Bookmark size={16} /> Watch Later</Link>
      <Link to="/history"><Clock size={16} /> Watch History</Link>
    </nav>}
    <main id="main-content" tabIndex={-1}>
      {pathname !== "/" && <Link to="/" className="link inline-flex gap-2 items-center mb-5"><ArrowLeft size={16} />All videos</Link>}
      <Routes>
        <Route path="/" element={<Catalog />} />
        <Route path="/motion-lab" element={<Catalog motion />} />
        <Route path="/register" element={<ViewerAccount register key="register" />} />
        <Route path="/login" element={<ViewerAccount key="login" />} />
        <Route path="/channel" element={<ViewerChannel />} />
        <Route path="/channel/:username" element={<ViewerChannel />} />
        <Route path="/history" element={<Library />} />
        <Route path="/watch-later" element={<Library saved />} />
        <Route path="/youtube/:id" element={<GuestWatch />} />
        <Route path="/watch/:id" element={<Lesson />} />
        {Object.entries(info).map(([slug, [title, body]]) => <Route key={slug} path={"/" + slug} element={
          <article className="panel space-y-5 max-w-3xl mx-auto leading-7">
            <h1>{title}</h1><p>{body}</p>
            {slug === "privacy" && <p>Optional channel covers are cropped and re-encoded without original file metadata. We store your channel privately with your account. Publishing makes the cover, channel name and username visible to visitors. You can change visibility or remove the image in My Channel. Previously downloaded copies may remain with visitors.</p>}
            {slug === "privacy" && <p><a className="link" href="https://policies.google.com/privacy">Google Privacy Policy</a></p>}
            {slug === "terms" && <p><a className="link" href="https://www.youtube.com/t/terms">YouTube Terms of Service</a></p>}
            <p>Operated by Hariom Pandey, India</p>
            <a className="link" href={"mailto:" + contact}>{contact}</a>
          </article>
        } />)}
        <Route path="*" element={<h1>Page not found</h1>} />
      </Routes>
    </main>
    <footer className="mt-12 px-5 py-7 border-t border-[var(--edge)] space-y-4">
      <nav className="row muted" aria-label="Information">
        {Object.entries(info).map(([slug,[title]]) => <Link className="link" key={slug} to={"/" + slug}>{title}</Link>)}
      </nav>
      {!user && <p className="muted">Watch for free. <Link className="link" to="/login">Log in</Link> to keep a personal library.</p>}
      <p className="muted">StreamSphere · Hariom Pandey · India</p>
    </footer>
  </div>;
}
