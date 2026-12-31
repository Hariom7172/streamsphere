import MembershipProvider from "../context/MembershipProvider";
import { useMembership } from "../context/useMembership";
import { pages } from "../services/pages";
import { Suspense, useState } from "react";
import { useAuth } from "../context/useAuth";
import { Link, Outlet, useLocation } from "react-router-dom";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";
import { Skeleton } from "../components/common/Feedback";

export default function MainLayout() {
  const { user } = useAuth();
  return <MembershipProvider key={user?._id || "guest"}><Shell /></MembershipProvider>;
}

function Shell() {
  const { loading, user } = useAuth();
  const { label } = useMembership();
  const [collapsed, collapse] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();
  const close = () => setDrawer(false);
  function toggle() {
    if (matchMedia("(min-width: 1024px)").matches) collapse(!collapsed);
    else setDrawer(!drawer);
  }
  return <div className={collapsed ? "shell compact" : "shell"}>
    <a href="#main-content" className="skip">Skip to content</a>
    <Navbar key={pathname} onMenuClick={toggle} menuOpen={drawer} collapsed={collapsed} />
    <Sidebar planName={label} isOpen={drawer} onClose={close} admin={user?.role === "admin"} />
    <main id="main-content" tabIndex={-1}>
      <Suspense fallback={<Skeleton />}>
        {loading ? <Skeleton /> : <Outlet key={user?._id || "guest"} />}
      </Suspense>
    </main>
    <footer className="mx-auto px-5 pb-8 max-w-7xl space-y-4">
      <nav aria-label="Platform information" className="row muted">
        {Object.entries(pages).map(([slug, [title]]) => <Link key={slug} className="link" to={"/" + slug}>
          {title}{slug === "refunds" ? " (draft)" : ""}</Link>)}
      </nav>
      <p className="muted">StreamSphere · Operated by Hariom Pandey, India</p>
    </footer>
  </div>;
}
