import { useEffect, useState } from "react";

export function Skeleton() {
  return <div className="skeleton" role="status"><span className="sr-only">Loading…</span>
    <i /><i /><i />
  </div>;
}

export function Notices() {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let timer;
    function show({ detail }) {
      clearTimeout(timer);
      setNotice(detail);
      timer = setTimeout(() => setNotice(""), 3500);
    }
    window.addEventListener("streamsphere:notice", show);
    return () => { clearTimeout(timer); window.removeEventListener("streamsphere:notice", show); };
  }, []);
  return <div role="status" aria-live="polite" className={notice ? "notice" : "sr-only"}>{notice}</div>;
}

export function Feedback({ resource }) {
  if (resource.loading) return <Skeleton />;
  if (resource.error) return <div role="alert" className="row problem py-4">
    {resource.error}<button className="btn secondary" onClick={resource.reload}>Retry</button>
  </div>;
  return null;
}

export function Pager({ data, onPage }) {
  if (!data || (data.page <= 1 && !data.hasNextPage)) return null;
  return <nav aria-label="Pages" className="row justify-center py-4">
    <button className="btn secondary" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>Previous</button>
    <span className="muted">Page {data.page}</span>
    <button className="btn secondary" disabled={!data.hasNextPage} onClick={() => onPage(data.page + 1)}>Next</button>
  </nav>;
}

export function ActionError({ action }) {
  return action.error && <p role="alert" className="problem">{action.error}</p>;
}
