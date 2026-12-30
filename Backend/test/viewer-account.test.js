import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { libraryHandler } from "../viewer/library.js";
import { memoryStore } from "./viewer-store.js";

const origin = "https://viewer.example";
function fixture() {
  let time = 1;
  const handler = libraryHandler(memoryStore(), origin, () => time);
  return {
    expire() { time += 8 * 86400000; },
    async call(body, cookie = "", extra = {}) {
      const headers = { origin, cookie, "content-type": "application/json", "x-streamsphere": "1", ...extra };
      const res = {
        setHeader(name, val) { this[name] = val; },
        end(value) { this.body = JSON.parse(value); },
      };
      await handler({ method: body ? "POST" : "GET", headers, url: "/api/library", body }, res);
      assert.equal(res["Cache-Control"], "private, no-store");
      return { status: res.statusCode, body: res.body, cookie: res["Set-Cookie"] };
    },
  };
}

test("viewer writes need the correct origin, request header and private session", async () => {
  const { call } = fixture();
  assert.equal((await call()).body.user, null);
  assert.equal((await call({ action: "save" })).status, 401);
  assert.equal((await call({ action: "register" }, "", { origin: "https://other.example" })).status, 403);
  assert.equal((await call(null, "", { "x-streamsphere": "" })).status, 403);
  assert.equal((await call({ action: "register", username: "test", password: "short" })).status, 400);
});

test("registration is atomic, sessions expire and one logout does not end a second device", async () => {
  const { call, expire } = fixture();
  const credentials = { username: "Viewer", password: randomUUID() };
  const results = await Promise.all([1,2].map(() => call({ action: "register", ...credentials })));
  assert.deepEqual(results.map(r => r.status).sort(), [201,409]);
  assert(results.every(r => !r.cookie));
  assert.equal((await call({ action: "login", ...credentials, password: randomUUID() })).status, 401);
  const first = await call({ action: "login", ...credentials });
  assert.match(first.cookie, /HttpOnly; Secure; SameSite=Lax/);
  assert.deepEqual(first.body, { user: { username: "viewer" }, history: [], later: [] });
  const second = await call({ action: "login", ...credentials });
  await call({ action: "logout", account: "viewer" }, first.cookie);
  assert.equal((await call(null, first.cookie)).body.user, null);
  assert.equal((await call(null, second.cookie)).body.user.username, "viewer");
  expire();
  assert.equal((await call({ action: "save", account: "viewer", id: "original-wave" }, second.cookie)).status, 401);
});

test("viewer library separates accounts, merges overlapping writes and keeps playback independent of saving", async () => {
  const { call } = fixture();
  async function account(username) {
    const password = randomUUID();
    await call({ action: "register", username, password });
    return (await call({ action: "login", username, password })).cookie;
  }
  const a = await account("alpha"), b = await account("bravo");
  const change = (action, id, cookie = a) => call({ account: "alpha", action, id }, cookie);
  await Promise.all([change("save", "yt:abcdefghijk"),change("played", "original-wave")]);
  await change("save", "yt:abcdefghijk");
  assert.equal((await change("save", "original-spiral", b)).status, 409);
  assert.equal((await change("save", "../../../invalid")).status, 400);
  assert.deepEqual((await call(null, a)).body, { user: { username: "alpha" }, later:["yt:abcdefghijk"], history:["original-wave"] });
  assert.deepEqual((await call(null, b)).body, { user: { username: "bravo" }, later:[], history:[] });
  await change("remove", "yt:abcdefghijk");
  await change("clear-history");
  assert.deepEqual((await call(null, a)).body, { user: { username: "alpha" }, later:[], history:[] });
});
