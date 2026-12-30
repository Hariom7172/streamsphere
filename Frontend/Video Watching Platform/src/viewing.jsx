import { useEffect, useState } from "react";
import { Link, Route, Routes, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Moon, Play, Search, Sun, X } from "lucide-react";
import mark from "../public/mark.svg";
import VideoGrid from "./components/VideoGrid";
import YouTubePlayer from "./components/YouTubePlayer";
import { Original } from "./pages/Original";
import { originals } from "./services/catalog";
import { contact } from "./services/pages";
import "./index.css";

const info = {
  about: ["About StreamSphere", "Browse public YouTube videos selected for India and explore Motion Lab, our collection of twelve silent visual lessons on motion, sound and geometry."],
  privacy: ["Privacy", "StreamSphere uses YouTube API Services. Search runs in your browser. StreamSphere does not save watch history for guests. Vercel processes requests including IP address, category and video links. Loading thumbnails and the embedded player sends connection and device information to Google. YouTube may use cookies or device storage and process playback activity under its own privacy policy."],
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

function Catalog() {
  const { items, status } = useFeed();
  const topics = ["All", ...new Set([...items, ...originals].map(video => video.category)), "Motion Lab"];
  const [params, setParams] = useSearchParams();
  const selected = params.get("category");
  const active = topics.includes(selected) ? selected : "All";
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
        <h1>Explore videos</h1>
        <div role="search" className="flex items-center gap-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 w-full sm:w-80">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={query} onChange={event => { setLimit(18); setQuery(event.target.value); }}
            className="py-3 w-full min-w-0" aria-label="Search videos" placeholder="Search this collection" />
          {query && <button aria-label="Clear search" onClick={() => setQuery("")} className="icon"><X size={16} /></button>}
        </div>
      </div>
      <div className="chips" role="group" aria-label="Browse by category">
        {topics.map(topic => <button className={"btn shrink-0 rounded-full " + (topic === active ? "" : "secondary")}
          key={topic} aria-pressed={topic === active}
          onClick={() => { setLimit(18); setParams(topic === "All" ? {} : { category: topic }); }}>{topic}</button>)}
      </div>
      {active !== "Motion Lab" && status}
    </div>
    {!!youtube.length && <section className="space-y-4">
      <h2>From YouTube · India</h2>
      <VideoGrid videos={youtube.slice(0, limit)} />
      {youtube.length > limit && <button className="btn secondary" onClick={() => setLimit(limit + 18)}>More from YouTube</button>}
    </section>}
    {!!videos.length && <section className="space-y-4">
      <div className="row justify-between">
        <h2>Motion Lab · StreamSphere Originals</h2>
        {videos.length === originals.length && <Link className="btn secondary" to="/watch/original-spiral"><Play size={16} />Watch the spiral</Link>}
      </div>
      <VideoGrid videos={videos} />
    </section>}
    {!videos.length && !youtube.length && <div className="space-y-4">
      {!status && <p role="status">No matching videos. Try another title or topic.</p>}
      <button className="btn" onClick={() => { setLimit(18); setQuery(""); setParams({}); }}>Show all videos</button>
    </div>}
  </div>;
}

function GuestWatch() {
  const { id } = useParams();
  const { items, status } = useFeed();
  const video = items.find(item => item._id === id);
  if (video) return <YouTubePlayer video={video} />;
  return <section className="space-y-4"><h1>Watch on YouTube</h1>
    {status || <p>This video is no longer in the collection.</p>}
    {/^[\w-]{11}$/.test(id) && <a className="link" href={"https://www.youtube.com/watch?v=" + id}>Open on YouTube</a>}
  </section>;
}

function Lesson() {
  const { id } = useParams();
  return <Original key={id} id={id} />;
}

export default function Viewer() {
  const { pathname } = useLocation();
  const [light, setLight] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? "light" : "dark";
  }, [light]);
  useEffect(() => {
    window.scrollTo(0, 0);
    const heading = document.querySelector("main h1");
    document.title = (heading?.textContent || "Watch") + " · StreamSphere";
  }, [pathname]);
  return <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
    <a className="skip" href="#main-content">Skip to content</a>
    <header className="row justify-between py-4">
      <Link to="/" className="brand" aria-label="StreamSphere home"><img alt="" src={mark} />StreamSphere</Link>
      <button className="icon secondary" aria-label={light ? "Dark theme" : "Light theme"}
        onClick={() => setLight(!light)}>{light ? <Moon size={19} /> : <Sun size={19} />}</button>
    </header>
    <main id="main-content" tabIndex={-1}>
      {pathname !== "/" && <Link to="/" className="link inline-flex gap-2 items-center mb-5"><ArrowLeft size={16} />All videos</Link>}
      <Routes>
        <Route path="/" element={<Catalog />} />
        <Route path="/youtube/:id" element={<GuestWatch />} />
        <Route path="/watch/:id" element={<Lesson />} />
        {Object.entries(info).map(([slug, [title, body]]) => <Route key={slug} path={"/" + slug} element={
          <article className="panel space-y-5 max-w-3xl mx-auto leading-7">
            <h1>{title}</h1><p>{body}</p>
            {slug === "privacy" && <p><a className="link" href="https://policies.google.com/privacy">Google Privacy Policy</a></p>}
            {slug === "terms" && <p><a className="link" href="https://www.youtube.com/t/terms">YouTube Terms of Service</a></p>}
            <p>Operated by Hariom Pandey, India</p>
            <a className="link" href={"mailto:" + contact}>{contact}</a>
          </article>
        } />)}
        <Route path="*" element={<h1>Page not found</h1>} />
      </Routes>
    </main>
    <footer className="mt-12 py-7 border-t border-[var(--edge)] space-y-4">
      <nav className="row muted" aria-label="Information">
        {Object.entries(info).map(([slug,[title]]) => <Link className="link" key={slug} to={"/" + slug}>{title}</Link>)}
      </nav>
      <p className="muted">Guest viewing · Watch history and personal features require an account in the full app.</p>
      <p className="muted">StreamSphere · Hariom Pandey · India</p>
    </footer>
  </div>;
}
