import { useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import { Info, Home, Compass, Users, Heart, Clock, PlayCircle, ListVideo, MessageCircle, UploadCloud,
  Video, ChartColumn, Bell, Bookmark, Settings, Shield, Flag, X, Radio, CircleUserRound } from "lucide-react";

const links = [
  ["Browse", ["/", Home, "Home"], ["/explore", Compass, "Explore"], ["/feed", Radio, "Following"],
    ["/subscriptions", Users, "Subscriptions"], ["/tweets", MessageCircle, "Tweets"]],
  ["Library", ["/continue-watching", PlayCircle, "Continue watching"], ["/watch-later", Bookmark, "Watch Later"],
    ["/history", Clock, "Watch History"], ["/liked-videos", Heart, "Liked Videos"], ["/playlists", ListVideo, "Playlists"]],
  ["Create", ["/studio", ChartColumn, "Creator Studio"], ["/videos", Video, "My videos"], ["/upload", UploadCloud, "Upload"],
    ["/channel", CircleUserRound, "My channel"]],
  ["Account", ["/settings", Settings, "Settings"], ["/notifications", Bell, "Notifications"], ["/reports", Flag, "My reports"], ["/about", Info, "About Us"], ["/contact", Info, "Contact Us"]],
];

export default function Sidebar({ isOpen, onClose, admin, sections = links }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (isOpen) dialog.current.showModal();
    else dialog.current.close();
    const wide = matchMedia("(min-width: 1024px)");
    wide.addEventListener("change", onClose);
    return () => wide.removeEventListener("change", onClose);
  }, [isOpen, onClose]);
  const menu = <nav aria-label="Main navigation">
    {sections.map(([title, ...items]) => <section key={title}>
      <h2>{title}</h2>
      {items.map(([path, Icon, label]) =>
        <NavLink key={path} to={path} end={path === "/"} title={label} aria-label={label} onClick={onClose}>
          <Icon size={19} /><span>{label}</span>
        </NavLink>)}
    </section>)}
    {admin && <NavLink to="/admin/reports" title="Review queue" aria-label="Review queue" onClick={onClose}>
      <Shield size={19} /><span>Review queue</span></NavLink>}
  </nav>;
  return <>
    <aside className="rail">{menu}</aside>
    <dialog ref={dialog} onCancel={onClose} className="drawer" aria-label="Navigation">
      <button className="icon" aria-label="Close navigation" onClick={onClose}><X size={20} /></button>
      {menu}
    </dialog>
  </>;
}
