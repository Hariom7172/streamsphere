import { withSessionLock } from "./session.js";
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env?.VITE_API_URL || "/api/v1",
  withCredentials: true,
  timeout: 30000,
});

let refreshing;
let sessionActive = false;
let account;
let sessionRevision = 0;
let accessRevision = 0;

export function sessionChanged(active) {
  sessionRevision++;
  sessionActive = Boolean(active);
  account = typeof active === "string" ? active : null;
  refreshing?.controller.abort();
  refreshing = undefined;
}

api.interceptors.request.use(config => {
  config.sessionRevision ??= sessionRevision;
  if (config.sessionRevision !== sessionRevision) throw new axios.CanceledError("Session changed");
  config.accessRevision = accessRevision;
  config.headers["X-StreamSphere"] = "1";
  if (account && !["/users/login", "/users/register"].includes(config.url)) config.headers["X-Account"] = account;
  if (sessionActive) config.headers["X-Session-Expected"] = "1";
  return config;
});

function refreshSession() {
  if (refreshing) return refreshing.pending;
  const controller = new AbortController();
  const pending = withSessionLock(async () => {
    if (controller.signal.aborted) throw new axios.CanceledError();
    if (typeof document !== "undefined" && navigator.locks) {
      // A different tab may have rotated both HTTP-only cookies while we waited.
      try {
        const result = await axios.get("/users/current-user", {
          baseURL: api.defaults.baseURL, timeout: 15000, withCredentials: true, signal: controller.signal,
        });
        if (account && result.data.data._id !== account) {
          window.dispatchEvent(new Event("streamsphere:changed"));
          throw new axios.CanceledError("Account changed");
        }
        return;
      } catch (error) {
        if (error.response?.status !== 401) throw error;
      }
    }
    await api.post("/users/refresh-token", null, { signal: controller.signal });
  })
    .then(() => { accessRevision++; })
    .finally(() => {
      if (refreshing?.controller === controller) refreshing = undefined;
    });
  refreshing = { controller, pending };
  return pending;
}

const excluded = ["/users/login", "/users/register", "/users/logout", "/users/refresh-token", "/appeals/suspension"];
api.interceptors.response.use(response => {
  if (response.config.sessionRevision !== sessionRevision && !excluded.includes(response.config.url)) {
    throw new axios.CanceledError("Obsolete session");
  }
  return response;
}, async error => {
  const config = error.config;
  if (error.response?.status === 409 && error.response.data?.message === "Account changed. Reload this page.") {
    window.dispatchEvent(new Event("streamsphere:changed"));
  }
  if (error.response?.status !== 401 || !config || excluded.includes(config.url)) throw error;
  // A delayed 401 must never replay a write under a different account.
  if (config.sessionRevision !== sessionRevision) throw error;
  if (!config.retried) {
    config.retried = true;
    try {
      // A concurrent request may already have renewed the cookie.
      if (config.accessRevision === accessRevision) await refreshSession();
      return api.request(config);
    } catch (refreshError) {
      if (config.sessionRevision !== sessionRevision || refreshError.response?.status !== 401) throw refreshError;
    }
  }
  sessionChanged(false);
  window.dispatchEvent(new Event("streamsphere:expired"));
  throw error;
});

export const messageFor = error => error.response?.data?.message || "Could not reach StreamSphere. Please retry.";
export default api;
