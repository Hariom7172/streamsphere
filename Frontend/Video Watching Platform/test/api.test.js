import { internalRoute } from "../src/services/session.js";
import test from "node:test";
import assert from "node:assert/strict";
import api, { sessionChanged } from "../src/services/api.js";

const refresh = "/users/refresh-token";

function unauthorized(config) {
  throw Object.assign(new Error("Unauthorized"), { config, response: { status: 401 } });
}

function setup(t, respond) {
  const calls = [];
  let expired = 0;
  const adapter = api.defaults.adapter;
  const originalWindow = globalThis.window;
  globalThis.window = new EventTarget();
  window.addEventListener("streamsphere:expired", () => { expired++; });
  sessionChanged(true);
  api.defaults.adapter = async config => {
    calls.push(config.url);
    assert.equal(config.withCredentials, true);
    await respond(config);
    return { status: 200, data: {}, config };
  };
  t.after(() => {
    api.defaults.adapter = adapter;
    sessionChanged(false);
    globalThis.window = originalWindow;
  });
  return { calls, expired: () => expired };
}

test("a delayed unauthorized write cannot cross a logout and new login", async t => {
  const sent = Promise.withResolvers();
  const release = Promise.withResolvers();
  const { calls, expired } = setup(t, async config => {
    sent.resolve();
    await release.promise;
    unauthorized(config);
  });
  const request = api.post("/playlists", { title: "Personal" });
  await sent.promise;
  sessionChanged(false);
  sessionChanged(true);
  release.resolve();
  await assert.rejects(request, /Unauthorized/);
  assert.deepEqual(calls, ["/playlists"]);
  assert.equal(expired(), 0);
});

test("logout during refresh cancels the old retry without expiring the new session", async t => {
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  const { calls, expired } = setup(t, async config => {
    if (config.url !== refresh) unauthorized(config);
    started.resolve();
    await release.promise;
  });
  const pending = api.delete("/subscriptions/example");
  await started.promise;
  sessionChanged(false);
  sessionChanged(true);
  release.resolve();
  await assert.rejects(pending, { code: "ERR_CANCELED" });
  assert.deepEqual(calls, ["/subscriptions/example", refresh]);
  assert.equal(expired(), 0);
});

test("simultaneous and delayed 401 responses share one rotation", async t => {
  const delayed = Promise.withResolvers();
  const { calls } = setup(t, async config => {
    if (config.retried || config.url === refresh) return;
    if (config.url === "/tweets") await delayed.promise;
    unauthorized(config);
  });
  const late = api.get("/tweets");
  await Promise.all([api.get("/playlists"), api.get("/subscriptions")]);
  delayed.resolve();
  await late;
  assert.equal(calls.filter(url => url === refresh).length, 1);
  for (const path of ["/playlists", "/subscriptions", "/tweets"]) {
    assert.equal(calls.filter(url => url === path).length, 2);
  }
});

test("rejected refresh expires the session once and cannot loop", async t => {
  const { calls, expired } = setup(t, unauthorized);
  const results = await Promise.allSettled([api.get("/playlists"), api.get("/subscriptions")]);
  assert(results.every(result => result.status === "rejected"));
  assert.equal(calls.filter(url => url === refresh).length, 1);
  assert.equal(expired(), 1);
});

test("a transient refresh failure leaves the session available for retry", async t => {
  const { calls, expired } = setup(t, config => {
    if (config.url === refresh) throw new Error("Network offline");
    unauthorized(config);
  });
  await assert.rejects(api.get("/playlists"), /Network offline/);
  assert.deepEqual(calls, ["/playlists", refresh]);
  assert.equal(expired(), 0);
});

test("invalid login never triggers a refresh", async t => {
  const { calls, expired } = setup(t, unauthorized);
  await assert.rejects(api.post("/users/login"), /Unauthorized/);
  assert.deepEqual(calls, ["/users/login"]);
  assert.equal(expired(), 0);
});

test("safe internal destinations retain search and fragment", () => {
  assert.equal(internalRoute("/playlists?page=2#list"), "/playlists?page=2#list");
  for (const target of ["https://other.invalid", "//other.invalid", "/\\other.invalid", "/\n/other.invalid", "/a/..//other.invalid", {}, null]) {
    assert.equal(internalRoute(target), "/");
  }
});
test("authenticated mutations carry account and CSRF headers", async t => {
  setup(t, config => {
    assert.equal(config.headers["X-Account"], "synthetic");
    assert.equal(config.headers["X-StreamSphere"], "1");
    assert.equal(config.headers["X-Session-Expected"], "1");
  });
  sessionChanged("synthetic");
  await api.put("/watch-later/mock");
});
