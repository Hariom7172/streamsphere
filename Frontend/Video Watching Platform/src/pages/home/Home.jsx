import { ContinueShelf, ExternalShelf } from "../Discovery";
import { originals } from "../../services/catalog";
import { useAuth } from "../../context/useAuth";
import { Link, useSearchParams } from "react-router-dom";
import { Upload } from "lucide-react";
import { useResource } from "../../hooks/useResource";
import { Feedback, Pager } from "../../components/common/Feedback";
import ChannelCover from "../../components/ChannelCover";
import VideoGrid from "../../components/VideoGrid";

import { categories } from "../../services/categories";

export default function Home({ explore = false, subscriptions = false }) {
  const [params, setParams] = useSearchParams();
  const query = params.get("query") || "";
  const category = params.get("category") || "All";
  const { user } = useAuth();
  const first = !subscriptions && Number(params.get("page") || 1) === 1;
  const lessons = first ? originals.filter(video =>
    (category === "All" || video.category === category) &&
    [video.title, video.description, video.category].join(" ").toLowerCase().includes(query.trim().toLowerCase())) : [];
  const sortBy = params.get("sortBy") || (explore ? "views" : "createdAt");
  const feed = useResource("/videos?" + new URLSearchParams({
    query, category, sortBy, ...(subscriptions ? { feed: "subscriptions" } : {}), limit: 12, page: params.get("page") || 1,
  }));
  function change(values) {
    setParams({ query, category, sortBy, ...values });
  }
  return <div className="space-y-6">
    {!explore && !subscriptions && !query && category === "All" && !params.has("page") &&
      (user?.coverImage ? <section className="studio-cover" aria-label="Your channel">
        <ChannelCover owner={user} />
        <div className="row justify-between p-4">
          <h1 className="min-w-0 break-all"><Link to="/channel">@{user.username}</Link></h1>
          <div className="row">
            <Link className="btn secondary" to="/studio">Change cover image</Link>
            <Link className="btn" to="/upload"><Upload size={16} /> Upload a video</Link>
          </div>
        </div>
      </section> : <div className="hero">
        <div className="orb" aria-hidden="true"><i /><i /><i /></div>
        <p className="eyebrow">StreamSphere · Discover</p>
        <h1>Find your next watch.</h1>
        <Link className="btn" to="/upload"><Upload size={16} /> Upload a video</Link>
        {user && <Link className="btn secondary ml-2" to="/studio">Add cover image</Link>}
      </div>)}
    <div className="row justify-between">
      {explore || subscriptions || query || category !== "All" || params.has("page")
        ? <h1>{subscriptions ? "Following" : explore ? "Explore" : "Discover videos"}</h1>
        : <h2>Discover videos</h2>}
      <select className="field sort" value={sortBy} aria-label="Sort videos"
        onChange={e => change({ sortBy: e.target.value })}>
        <option value="views">Most viewed</option><option value="createdAt">Newest</option>
        <option value="duration">Longest</option>
      </select>
    </div>
    {explore && <form className="row" onSubmit={e => {
      e.preventDefault();
      change({ query: e.currentTarget.searchText.value.trim() });
    }}>
      <input key={query} name="searchText" aria-label="Search library" maxLength={100}
        className="field flex-1 basis-52" placeholder="Search titles, descriptions and tags" defaultValue={query} />
      <button className="btn">Search</button>

    </form>}
    <div className="chips" role="group" aria-label="Browse by category">
      {categories.map(item => <button key={item} aria-pressed={category === item}
        onClick={() => change({ category: item })}
        className={"btn shrink-0 rounded-full " + (category === item ? "" : "secondary")}>{item}</button>)}
    </div>
    {first && user && !query && category === "All" && !explore && <ContinueShelf />}
    {first && <ExternalShelf key={category + ":" + query} category={category} query={query} />}
    <Feedback resource={feed} />
    {feed.data && (feed.data.videos.length > 0 || !lessons.length) && <VideoGrid videos={feed.data.videos}
      empty={query || category !== "All" ? "No matches in creator uploads. Try a different search or category." : subscriptions ? "Subscribe to creators to see their published videos here." : "No creator uploads yet. Upload the first one."} />}
    <Pager data={feed.data} onPage={page => change({ page })} />
    {lessons.length > 0 && <section className="space-y-4">
      <h2>Motion Lab <span className="muted">· StreamSphere Originals</span></h2>
      <VideoGrid videos={lessons} />
    </section>}
  </div>;
}
