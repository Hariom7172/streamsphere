import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { pages } from "./services/pages";
import { lazy, Suspense } from "react";
import { Routes, Route, Link } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import { Notices, Skeleton } from "./components/common/Feedback";

const Information = lazy(() => import("./pages/Information"));
const named = (factory, name) => lazy(() => factory().then(module => ({ default: module[name] })));
const YouTubeWatch = named(() => import("./pages/Discovery"), "YouTubeWatch");
const Home = lazy(() => import("./pages/home/Home"));
const Login = lazy(() => import("./pages/auth/Login"));
const Register = lazy(() => import("./pages/auth/Register"));
const Watch = lazy(() => import("./pages/Watch"));
const Messages = lazy(() => import("./pages/Messages"));
const VideoEditor = lazy(() => import("./pages/VideoEditor"));
const Plans = lazy(() => import("./components/PaymentSandbox"));
const Settings = lazy(() => import("./pages/Settings"));
const studio = () => import("./pages/Studio");
const Studio = named(studio, "Studio");
const Notifications = named(studio, "Notifications");
const moderation = () => import("./pages/Moderation");
const Reports = named(moderation, "Reports");
const Appeal = named(moderation, "Appeal");
const library = () => import("./pages/Library");
const Library = named(library, "Library");
const Channel = named(library, "Channel");
const Subscriptions = named(library, "Subscriptions");
const playlists = () => import("./pages/Playlists");
const Playlist = named(playlists, "Playlist");
const Playlists = named(playlists, "Playlists");

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    const name = pathname.split("/")[1];
    const title = pages[name]?.[0] || ({ "": "Discover videos", watch: "Watch", admin: "Review queue",
      feed: "Following", youtube: "YouTube video", studio: "Creator Studio" })[name] ||
      name.replaceAll("-", " ").replace(/^./, char => char.toUpperCase());
    document.title = title + " · StreamSphere";
    window.scrollTo(0,0);
  }, [pathname]);
  return <>
    <Notices />
    <Suspense fallback={<Skeleton />}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<MainLayout />}>
        {Object.keys(pages).map(slug => <Route key={slug} path={"/" + slug} element={<Information slug={slug} />} />)}
        <Route index element={<Home />} />
        <Route path="/explore" element={<Home explore />} />
        <Route path="/youtube/:videoId" element={<YouTubeWatch />} />
        <Route path="/watch/:id" element={<Watch />} />
        <Route path="/channel/:username" element={<Channel />} />
        <Route path="/tweets" element={<Messages />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/plans" element={<Plans pricing />} />
          <Route path="/videos" element={<Channel manage />} />
          <Route path="/upload" element={<VideoEditor />} />
          <Route path="/videos/:id/edit" element={<VideoEditor />} />
          <Route path="/playlists" element={<Playlists />} />
          <Route path="/playlists/:id" element={<Playlist />} />
          <Route path="/subscriptions" element={<Subscriptions />} />
          <Route path="/channel" element={<Channel />} />
          <Route path="/history" element={<Library history />} />
          <Route path="/liked-videos" element={<Library />} />
          <Route path="/feed" element={<Home subscriptions />} />
          <Route path="/watch-later" element={<Library section="watch-later" />} />
          <Route path="/continue-watching" element={<Library section="continue-watching" />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/studio" element={<Studio />} />
          <Route path="/dashboard" element={<Studio />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/admin/reports" element={<Reports admin />} />
        </Route>
        <Route path="/appeal" element={<Appeal />} />
        <Route path="*" element={<section className="panel space-y-4">
          <p className="eyebrow">404</p><h1>Page not found</h1>
          <Link className="btn" to="/">Back to home</Link>
        </section>} />
      </Route>
    </Routes>
    </Suspense>
  </>;
}
