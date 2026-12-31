import { useLocation } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./useAuth";
import { MembershipContext } from "./useMembership";
import api, { messageFor } from "../services/api";

export default function MembershipProvider({ children }) {
  const { user } = useAuth();
  const [state, setState] = useState({});
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(n => n + 1), []);
  const channel = useRef(null);
  const saved = useCallback(() => {
    refresh();
    channel.current?.postMessage("refresh");
  }, [refresh]);
  const { pathname } = useLocation();
  // Avoid spending the checkout rate budget on ordinary browsing and playback.
  const needed = /^\/(plans|studio|dashboard|settings|channel|videos)(\/|$)/.test(pathname) ||
    version > 0 || Boolean(state.data);
  const id = needed && user?._id;
  useEffect(() => {
    if (!id) return;
    const control = new AbortController();
    const { signal } = control;
    api.get("/payments/status?page=" + page, { signal }).then(({ data }) => {
      if (!signal.aborted) setState({ data:data.data });
    }).catch(error => {
      if (!signal.aborted) setState({ error:messageFor(error) });
    });
    return () => control.abort();
  }, [page, id, version]);
  useEffect(() => {
    if (!id) return;
    const bus = typeof BroadcastChannel === "function" && new BroadcastChannel("streamsphere-membership");
    if (bus) { channel.current = bus; bus.onmessage = refresh; }
    const visible = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", visible);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      if (bus) { bus.close(); channel.current = null; }
    };
  }, [id, refresh]);
  const { data, error } = state;
  const order = data?.openOrder;
  useEffect(() => {
    if (!data?.enabled || !order) return;
    const remaining = order?.entitled ? Date.parse(order.expiresAt) - Date.now() : 60000;
    const timer = setTimeout(refresh, Math.min(60000, Math.max(1000, remaining + 100)));
    return () => clearTimeout(timer);
  }, [data, order, refresh]);
  const plan = data?.plans?.find(item => item.id === data.activePlan);
  const label = order?.entitled && !order.planId ? "Legacy pass" : plan?.name;
  return <MembershipContext.Provider value={{ data, error, saved, refresh, setPage, plan, label }}>
    {children}
  </MembershipContext.Provider>;
}
