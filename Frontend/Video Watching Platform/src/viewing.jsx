import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Bookmark, Clapperboard, History, Home, Compass, ListVideo, ThumbsUp, Users, Menu, Moon, Play, Search, Sun, X } from "lucide-react";
import mark from "../public/mark.svg";
import VideoGrid from "./components/VideoGrid";
import YouTubePlayer from "./components/YouTubePlayer";
import Sidebar from "./components/common/Sidebar";
import { SaveVideo, ViewerAccount } from "./components/ViewerAccount";
import { ProfileMenu, WatchActions, Subscriptions, Playlists } from "./components/ViewerTools";
import { ViewerChannel } from "./components/ViewerChannel";
import ViewerPlans from "./components/ViewerPlans";
import { useAuth } from "./context/useAuth";
import { Original } from "./pages/Original";
import { originals } from "./services/catalog";
import { contact } from "./services/pages";
import "./index.css";

const info = {
  about: ["About StreamSphere", "Browse public YouTube videos selected for India and explore Motion Lab, our collection of twelve silent visual lessons on motion, sound and geometry."],
  privacy: ["Privacy", "StreamSphere uses YouTube API Services. Typing filters the current collection locally. When you submit a search, the title appears in the page URL and is sent through our server to YouTube. Video links may also request details from YouTube by ID. We save no guest watch history. Viewer accounts use a username, a salted password hash, session records and private lists in Vercel storage. Watch Later holds up to 100, 250 or 500 video IDs depending on your plan. History holds up to 100 recent IDs. If you preview a plan we store its name and expiry with your account. The sign-in cookie lasts up to seven days. Clear your history or remove saved videos from your library. Contact us for account deletion. Vercel processes requests including IP address, category and video links. Loading thumbnails and the embedded player sends connection and device information to Google. YouTube may use cookies or device storage and process playback activity under its own privacy policy."],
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
  const status = !feed ? <div role="status" className="video-grid loading-cards"><span className="sr-only">Loading YouTube videos…</span>{[1,2,3].map(i => <div key={i} className="skeleton" aria-hidden="true"><i /><i /><i /></div>)}</div> : !feed.length ?
    <p role="alert">YouTube is temporarily unavailable. <button className="link" onClick={() => {
      setFeed(null); retry(value => value + 1);
    }}>Retry YouTube</button></p> : null;
  return { items: feed || [], status, loading: feed === null };
}

const videoKey = video => video.source === "youtube" ? "yt:" + video._id : video._id;
const saveButton = video => <SaveVideo id={videoKey(video)} />;

function useLookup(params) {
  const [result, setResult] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!params) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    let active = true;
    fetch("/api/search?" + params, {
      credentials: "omit", signal: controller.signal, headers: { "X-StreamSphere": "1" },
    }).then(async response => {
      if (!response.ok) {
        if (response.status === 429) throw new Error("Try again in a minute.");
        throw new Error();
      }
      const { items } = await response.json();
      if (!Array.isArray(items)) throw new Error();
      if (active) setResult({ params, items });
    }).catch(error => {
      if (active) setResult({ params, error: error.message === "Try again in a minute." ?
        "Search limit reached. Try again in a minute." : "YouTube search is temporarily unavailable." });
    }).finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [params, attempt]);
  if (!params) return {};
  if (result?.params !== params) return { status: <p role="status">Searching YouTube…</p> };
  if (result.error) return { status: <p role="alert">{result.error} <button className="link"
    onClick={() => { setResult(null); retry(n => n + 1); }}>Retry search</button></p> };
  return { items: result.items };
}

function Catalog(props) {
  const [params] = useSearchParams();
  const { key } = useLocation();
  const submitted = (params.get("q") || "").trim().slice(0, 100);
  return <Collection key={submitted ? key : ""} {...props} submitted={submitted} />;
}

function Collection({ motion = false, explore = false, submitted }) {
  const { user } = useAuth();
  const { items, status: feedStatus } = useFeed();
  const navigate = useNavigate();
  const topics = ["All", ...new Set([...items, ...originals].map(video => video.category)), "Motion Lab"];
  const [params, setParams] = useSearchParams();
  const selected = params.get("category");
  const active = motion ? "Motion Lab" : topics.includes(selected) ? selected : "All";
  const [query, setQuery] = useState(submitted);
  const [limit, setLimit] = useState(18);
  const searching = !!submitted && query.trim() === submitted;
  const remote = useLookup(searching ? new URLSearchParams({ q: submitted }).toString() : "");
  const status = searching ? remote.status : active === "Motion Lab" ? null : feedStatus;
  function clearSearch() {
    setLimit(18);
    setQuery("");
    if (submitted) setParams({}, { replace: true });
  }
  function submit(event) {
    event.preventDefault();
    const text = query.trim();
    if (!text) return clearSearch();
    setLimit(18);
    navigate("/explore?" + new URLSearchParams({ q: text }));
  }
  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = item => {
    const text = [item.title, item.category, item.channelTitle, item.description].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  };
  const videos = originals.filter(item => (active === "All" || active === "Motion Lab" || item.category === active) && matches(item));
  const local = items.filter(item => (active === "All" || item.category === active) && matches(item));
  const youtube = remote.items ? [...remote.items, ...local.filter(item => !remote.items.some(hit => hit._id === item._id))] : local;
  return <div className="space-y-6">
    <div className="space-y-3">
      <div className="row justify-between">
        <div><p className="eyebrow mb-2">{searching ? "Search results" : motion ? "StreamSphere Originals" : explore ? "Find a new topic" : "Featured collections"}</p>
          <h1>{searching ? submitted : motion ? "Motion Lab" : explore ? "Explore by category" : "Explore videos"}</h1></div>
        <form role="search" onSubmit={submit} className="catalog-search">
          <input type="search" value={query} maxLength={100} enterKeyHint="search"
            onChange={event => {
              setLimit(18);
              if (!event.target.value) clearSearch();
              else setQuery(event.target.value);
            }}
            aria-label="Search videos" placeholder="Search videos and movies" />
          {query && <button type="button" aria-label="Clear search" onClick={clearSearch} className="icon"><X size={16} /></button>}
          <button type="submit" className="btn" aria-label="Submit search" title="Search YouTube"><Search size={19} /></button>
        </form>
      </div>
      {!motion && <div className={explore ? "chips topics-wrap" : "chips"} role="group" aria-label="Browse by category">
        {topics.map(topic => <button className={"btn shrink-0 rounded-full " + (topic === active ? "" : "secondary")}
          key={topic} aria-pressed={topic === active}
          onClick={() => { setLimit(18); setParams(topic === "All" ? {} : { category: topic }); }}>{topic}</button>)}
      </div>}
      {status}
    </div>
    {!!youtube.length && <section className="space-y-4">
      <h2>{searching && !remote.items?.length ? "Matches in the current collection" : "From YouTube · India"}</h2>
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
    {!videos.length && !youtube.length && !status && <div className="space-y-4">
      <p role="status">{searching ? "No playable matches. Try another title or spelling." : query.trim() ? "Press Enter or use the search button to search YouTube." : "No matching videos. Try another title or topic."}</p>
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
  const { later, history, liked = [], playlists = [] } = useAuth();
  const { items, status: feedStatus, loading } = useFeed();
  const listed = items.find(item => item._id === id);
  const lookup = useLookup(!loading && !listed && /^[\w-]{11}$/.test(id) ? "id=" + encodeURIComponent(id) : "");
  const status = loading ? feedStatus : lookup.status;
  const video = listed || lookup.items?.[0] ||
    (!lookup.items && (later.includes(key) || history.includes(key) || liked.includes(key) || playlists.some(list => list.videos.includes(key))) && externalCard(id));
  if (video) return <YouTubePlayer video={video} onPlay={onPlay} actions={<WatchActions id={key} video={video} />} />;
  return <section className="space-y-4"><h1>Watch on YouTube</h1>
    {status || <p>This video is unavailable for embedded playback.</p>}
    {/^[\w-]{11}$/.test(id) && <a className="link" href={"https://www.youtube.com/watch?v=" + id}>Open on YouTube</a>}
  </section>;
}

function Lesson() {
  const { id } = useParams();
  const onPlay = useRecordPlay(id);
  return <Original key={id} id={id} onPlay={onPlay} actions={<WatchActions id={id} />} />;
}

function Library({ saved }) {
  const { user, loading, history, later, liked = [], update } = useAuth();
  const { pathname } = useLocation();
  const { items, status } = useFeed();
  if (loading) return <p role="status">Checking session…</p>;
  if (!user) return <Navigate replace to="/login" state={{ from: pathname }} />;
  const cards = new Map([...items, ...originals].map(video => [videoKey(video), video]));
  const resolve = ids => ids.map(id => cards.get(id) ||
    (id.startsWith("yt:") && externalCard(id.slice(3)))).filter(Boolean);
  if (pathname === "/subscriptions") return <Subscriptions catalog={[...items,...originals]} status={status} />;
  if (pathname === "/playlists") return <Playlists cards={resolve} keyOf={videoKey} />;
  if (pathname === "/liked-videos") return <section className="space-y-5"><h1>Liked Videos</h1>
    <VideoGrid videos={resolve(liked)} empty="Choose Like while watching a video to see it here."
      actions={video => <button className="btn secondary" onClick={() => update("unlike", videoKey(video))}>Remove like</button>} /></section>;
  const videos = resolve(saved ? later : history);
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
  const { pathname, state } = useLocation();
  const authFrom = ["/login","/register"].includes(pathname) ? state?.from : pathname;
  const { user, loading, preview } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const [compact, setCompact] = useState(false);
  const close = useCallback(() => setDrawer(false), []);
  const sections = [
    ["Discover", ["/", Home, "Home"], ["/explore", Compass, "Explore"], ["/subscriptions", Users, "Subscriptions"]],
    ["Library", ["/watch-later", Bookmark, "Watch Later"], ["/history", History, "Watch History"],
      ["/liked-videos", ThumbsUp, "Liked Videos"], ["/playlists", ListVideo, "Playlists"]],
    ["Create", ["/studio", Clapperboard, "Creator Studio"]],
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
      <button className="icon" aria-expanded={matchMedia("(min-width: 1024px)").matches ? !compact : drawer} aria-label="Toggle navigation" onClick={() => {
        if (matchMedia("(min-width: 1024px)").matches) setCompact(!compact);
        else setDrawer(true);
      }}><Menu size={22} /></button>
      <Link to="/" className="brand mr-auto" aria-label="StreamSphere home"><img alt="" src={mark} /><span>StreamSphere</span></Link>
      <button className="icon secondary" aria-label={light ? "Dark theme" : "Light theme"}
        onClick={() => setLight(!light)}>{light ? <Moon size={19} /> : <Sun size={19} />}</button>
      {user ? <ProfileMenu /> : !loading && <div className="auth-links">
        <Link className="btn secondary" to="/login" state={{ from: authFrom }}>Login</Link>
        <Link className="btn" to="/register" state={{ from: authFrom }}>Register</Link>
      </div>}
    </header>
    <Sidebar isOpen={drawer} onClose={close} sections={sections} preview={preview} />

    <main id="main-content" tabIndex={-1}>
      {pathname !== "/" && <Link to="/" className="link inline-flex gap-2 items-center mb-5"><ArrowLeft size={16} />All videos</Link>}
      <Routes>
        <Route path="/" element={<Catalog />} />
        <Route path="/explore" element={<Catalog explore />} />
        <Route path="/plans" element={<ViewerPlans />} />
        {["subscriptions", "playlists", "liked-videos"].map(path => <Route key={path} path={"/" + path} element={<Library />} />)}
        <Route path="/studio" element={<div className="space-y-5">
          <h1>Creator Studio</h1><ViewerChannel />
        </div>} />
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
            {slug === "privacy" && <p>Optional avatars and covers are cropped and re-encoded without original file metadata. We use authenticated media storage and keep a private display copy with your account. Publishing makes the avatar, cover, channel name and username visible to visitors. Your playlists, likes and subscriptions remain private. You can change visibility or remove the image in My Channel. Previously downloaded copies may remain with visitors.</p>}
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
      <p className="muted">StreamSphere · Hariom Pandey · India</p>
    </footer>
  </div>;
}
