import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { libraryHandler } from "../viewer/library.js";
import { memoryStore } from "./viewer-store.js";
import { saveImages } from "../viewer/media.js";

test("authenticated media rolls back conflicts and replaces only eligible old images", async () => {
  const removed = [];
  const old = "streamsphere-watch/profiles/" + randomUUID();
  const uploader = {
    async upload(image, options) {
      assert.equal(options.type, "authenticated");
      assert.equal(options.overwrite, false);
      return { ...options, format: "webp" };
    },
    async destroy(id, options) {
      assert.equal(options.type, "authenticated");
      removed.push(id);
      return { result: "ok" };
    },
  };
  const account = () => ({ media:{ avatar:old, coverImage:"other/project" }, channel:{ avatar:"new",coverImage:"" } });
  const loser = account();
  assert.equal(await saveImages(loser, {avatar:"new"}, async () => false, uploader), false);
  assert.deepEqual(removed, [loser.media.avatar]);
  const winner = account();
  await saveImages(winner, {avatar:"new",coverImage:null}, async () => true, uploader);
  assert.deepEqual(removed, [loser.media.avatar, old]);
  assert(!winner.media.coverImage);
});

test("private likes, subscriptions, playlists and avatars work on existing accounts", async () => {
  const {call} = fixture();
  const sharp = createRequire(new URL("../viewer/package.json", import.meta.url))("sharp");
  const jpeg = await sharp({create:{width:400,height:400,channels:3,background:"#7373ee"}}).jpeg().toBuffer();
  const avatar = "data:image/jpeg;base64," + jpeg.toString("base64");
  const auth = {username:"member",password:randomUUID()};
  assert.equal((await call({...auth,action:"register",avatar})).status,201);
  const { cookie,body } = await call({...auth,action:"login"});
  assert.match(body.user.channel.avatar,/^data:image\/webp;base64,/);
  const change = (action,id="original-wave") => call({action,id,list:"Ideas",account:"member"},cookie);
  assert.equal((await change("subscribe","member")).status,400);
  assert.equal((await change("subscribe","missing")).status,404);
  assert.equal((await change("subscribe","ss:motion")).status,200);
  await change("like"); await change("like");
  await change("create-list"); await change("add-item"); await change("add-item");
  const profile = (await call(null,cookie)).body;
  assert.deepEqual(profile.subscriptions,["ss:motion"]);
  assert.deepEqual(profile.liked,["original-wave"]);
  assert.deepEqual(profile.playlists,[{name:"Ideas",videos:["original-wave"]}]);
  assert.equal((await change("remove-item")).body.playlists[0].videos.length,0);
  assert.equal((await change("delete-list")).body.playlists.length,0);
  assert.equal((await change("unsubscribe","ss:motion")).body.subscriptions.length,0);
  assert.equal((await change("unlike")).body.liked.length,0);
  const cleared = await call({action:"channel",avatar:null,account:"member",version:profile.user.channel.version},cookie);
  assert.equal(cleared.body.user.channel.avatar,"");
});

const origin = "https://viewer.example";
function fixture(store = memoryStore()) {
  let time = 1;
  const handler = libraryHandler(store, origin, () => time);
  return {
    expire() { time += 8 * 86400000; },
    advance(days) { time += days * 86400000; },
    async call(body, cookie = "", extra = {}, url = "/api/library") {
      const headers = { origin, cookie, "content-type": "application/json", "x-streamsphere": "1", ...extra };
      const res = {
        setHeader(name, val) { this[name] = val; },
        end(value) { this.body = JSON.parse(value); },
      };
      await handler({ method: body ? "POST" : "GET", headers, url, body }, res);
      assert.equal(res["Cache-Control"], "private, no-store");
      return { status: res.statusCode, body: res.body, cookie: res["Set-Cookie"] };
    },
  };
}

test("viewer defaults to Free and cannot self-authorize premium access", async () => {
  const {call} = fixture();
  const catalog = await call(null,"",{},"/api/library?plans=1");
  assert.deepEqual(catalog.body.plans.map(p => [p.id,p.amount]),[["free",0],["plus",3900],["pro",7900]]);
  const credentials = {username:"member",password:randomUUID()};
  await call({...credentials,action:"register"});
  const login = () => call({...credentials,action:"login"});
  const first = await login();
  const select = (id, cookie, account="member") => call({action:"preview-plan",id,account,amount:1,endsAt:1},cookie);
  assert.equal((await select("pro","")).status,401);
  assert.equal((await select("pro",first.cookie,"someone")).status,409);
  assert.equal(catalog.body.checkoutEnabled,false);
  assert.equal(first.body.preview,undefined);
  for (const id of ["plus","pro","free"]) assert.equal((await select(id,first.cookie)).status,403);
  const create = i => call({action:"create-list",list:"List "+i,account:"member"},first.cookie);
  for(let i=0;i<20;i++) assert.equal((await create(i)).status,200);
  assert.equal((await create(20)).status,400);
  assert.equal((await select("plus",first.cookie)).status,403);
  assert.equal((await create(20)).status,400);
  const after = (await login()).body;
  assert.equal(after.preview,undefined);
  assert.equal(after.playlists.length,20);
});

test("legacy free library capacity expires without deleting excess items or granting a plan", async () => {
  const store = memoryStore();
  const { call, advance } = fixture(store);
  const credentials = {username:"member",password:randomUUID()};
  await call({...credentials, action:"register"});
  const key = "viewers/" + createHash("sha256").update("member").digest("hex") + ".json";
  const { value, version } = await store.read(key);
  value.preview = {id:"plus",endsAt:86400000};
  value.playlists = Array.from({length:20},(_,i)=>({name:"List "+i,videos:[]}));
  await store.write(key,value,version);
  const { cookie, body } = await call({...credentials,action:"login"});
  assert.equal(body.preview,undefined);
  const add = list => call({action:"create-list",account:"member",list},cookie);
  assert.equal((await add("Extra")).status,200);
  advance(1);
  assert.equal((await add("Too many")).status,400);
  assert.equal((await call(null,cookie)).body.playlists.length,21);
});

test("viewer writes need the correct origin, request header and private session", async () => {
  const { call } = fixture();
  assert.equal((await call()).body.user, null);
  assert.equal((await call({ action: "save" })).status, 401);
  assert.equal((await call({ action: "register" }, "", { origin: "https://other.example" })).status, 403);
  assert.equal((await call(null, "", { "x-streamsphere": "" })).status, 403);
  assert.equal((await call({ action: "register", username: "test", password: "short" })).status, 400);
});

test("a signup cover stays private and only its owner can change or publish it", async () => {
  const { call } = fixture();
  const sharp = createRequire(new URL("../viewer/package.json", import.meta.url))("sharp");
  const jpeg = await sharp({create:{width:1600,height:400,channels:3,background:"#7373ee"}})
    .withMetadata().jpeg().toBuffer();
  const coverImage = "data:image/jpeg;base64," + jpeg.toString("base64");
  const credentials = { username: "creator", password: randomUUID() };
  const query = () => call(null, "", {}, "/api/library?channel=creator");
  const create = { ...credentials, action:"register", channelName:"Studio", coverImage, published:true };
  assert.equal((await call(create)).status, 201);
  assert.equal((await query()).status, 404);
  const { body, cookie } = await call({ ...credentials, action:"login" });
  const channel = body.user.channel;
  assert.equal(channel.published,false);
  assert.match(channel.coverImage,/^data:image\/webp;base64,/);
  const metadata = await sharp(Buffer.from(channel.coverImage.split(",")[1],"base64")).metadata();
  assert.equal(metadata.width,metadata.height * 4);
  assert.equal(metadata.exif,undefined);
  const publish = { action:"channel", account:"creator", channelName:"Studio", version:channel.version, published:true };
  assert.equal((await call(publish)).status,401);
  assert.equal((await call({...publish,account:"another"},cookie)).status,409);
  assert.equal((await call({...publish,coverImage:"data:image/jpeg;base64,/9j/YQ=="},cookie)).status,400);
  assert.equal((await query()).status,404);
  const saved = await call(publish,cookie);
  assert.equal(saved.status,200);
  assert.deepEqual((await query()).body,{username:"creator",name:"Studio",coverImage:channel.coverImage});
  assert.equal((await call(publish,cookie)).status,409);
  const clear = await call({...publish,version:saved.body.user.channel.version,published:false,coverImage:null},cookie);
  assert.equal(clear.body.user.channel.coverImage,"");
  assert.equal((await query()).status,404);
});

test("failed image checks leave no account and an existing viewer can create a channel", async () => {
  const { call } = fixture();
  const credentials = { username:"member",password:randomUUID() };
  const create = { action:"register", ...credentials };
  assert.equal((await call({ ...create, coverImage:"data:image/svg+xml;base64,PHN2Zy8+" })).status,400);
  assert.equal((await call({ ...create, coverImage:"x".repeat(1260000) })).status,413);
  assert.equal((await call(create)).status,201);
  const { cookie } = await call({ ...credentials, action:"login" });
  await call({ action:"save",account:"member",id:"original-wave" },cookie);
  const edit = await call({ action:"channel",account:"member",channelName:"My channel" },cookie);
  assert.equal(edit.body.user.channel.name,"My channel");
  assert.deepEqual(edit.body.later,["original-wave"]);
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
