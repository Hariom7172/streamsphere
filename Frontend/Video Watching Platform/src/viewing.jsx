import { useEffect, useState } from "react";
import { Link, Route, Routes, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Moon, Play, Search, Sun, X } from "lucide-react";
import mark from "../public/mark.svg";
import VideoGrid from "./components/VideoGrid";
import { Original } from "./pages/Original";
import { originals } from "./services/catalog";
import { contact } from "./services/pages";
import "./index.css";

const topics = ["All", ...new Set(originals.map(video => video.category))];
const info = {
  about: ["About StreamSphere", "Motion Lab is a free collection of short, silent visual lessons by StreamSphere. Watch how a wave moves, an orbit changes or a pattern forms. Each video includes a short text explanation."],
  privacy: ["Privacy", "You can watch without an account. Search and filtering run in your browser. Category names and video links appear in the URL. This edition has no advertising, analytics scripts or third-party players. Vercel serves the pages and media and may process connection and request data to operate and secure the site."],
  terms: ["Terms of use", "This collection is free to watch. You can share a link to any lesson. Contact the operator for permission to republish a video."],
  copyright: ["Copyright reporting", "To report a copyright concern, email the link to the lesson, identify the work involved and explain your connection to it. Include a reply address so the operator can follow up."],
  contact: ["Contact", "For support, feedback, accessibility, grievances or business inquiries, email the operator. Include the lesson title for playback issues. Please leave out passwords and other private information."],
};

function Catalog() {
  const [params, setParams] = useSearchParams();
  const selected = params.get("category");
  const active = topics.includes(selected) ? selected : "All";
  const [query, setQuery] = useState("");
  const words = query.trim().toLowerCase().split(/\s+/);
  const videos = originals.filter(item => {
    const text = [item.title, item.category, item.description].join(" ").toLowerCase();
    return (active === "All" || item.category === active) && words.every(word => text.includes(word));
  });
  return <div className="space-y-6">
    <header className="hero">
      <div className="orb" aria-hidden="true"><i /><i /><i /></div>
      <p className="eyebrow">StreamSphere Originals</p>
      <h1>Motion Lab</h1>
      <p className="mb-5 max-w-[65%] text-sm sm:text-base">12 silent videos about waves, orbits and patterns.</p>
      <Link className="btn" to="/watch/original-spiral"><Play size={16} fill="currentColor" />Watch the spiral</Link>
    </header>
    <div className="space-y-3">
      <div className="row justify-between">
        <h2>Explore videos</h2>
        <div role="search" className="flex items-center gap-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 w-full sm:w-80">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)}
            className="py-3 w-full min-w-0" aria-label="Search videos" placeholder="Search by title or topic" />
          {query && <button aria-label="Clear search" onClick={() => setQuery("")} className="icon"><X size={16} /></button>}
        </div>
      </div>
      <div className="row gap-2" role="group" aria-label="Browse by category">
        {topics.map(topic => <button className={"btn rounded-full " + (topic === active ? "" : "secondary")}
          key={topic} aria-pressed={topic === active}
          onClick={() => setParams(topic === "All" ? {} : { category: topic })}>{topic}</button>)}
      </div>
      <p role="status" className="muted">{videos.length} {videos.length === 1 ? "video" : "videos"}</p>
    </div>
    <VideoGrid videos={videos} empty="No matching videos. Try another title or topic." />
    {!videos.length && <button className="btn" onClick={() => { setQuery(""); setParams({}); }}>Show all videos</button>}
  </div>;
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
    document.title = (heading?.textContent || "Motion Lab") + " · StreamSphere";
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
        <Route path="/watch/:id" element={<Lesson />} />
        {Object.entries(info).map(([slug, [title, body]]) => <Route key={slug} path={"/" + slug} element={
          <article className="panel space-y-5 max-w-3xl mx-auto leading-7">
            <h1>{title}</h1><p>{body}</p>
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
      <p className="muted">StreamSphere · Hariom Pandey · India</p>
    </footer>
  </div>;
}
