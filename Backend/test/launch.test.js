import { Video } from "../src/models/video.model.js";
import { Types } from "mongoose";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { fixture, png } from "./fixture.js";
import { fetchYouTube, youtubeService } from "../src/services/youtube.js";
import { publicFeed } from "../api/discover.js";
import { publicSearch } from "../api/search.js";
import { Payment, PaymentEvent } from "../src/models/payment.model.js";
import { entitled, reconcileDue, settings } from "../src/services/razorpay.js";

test("guest feed rejects user input, merges parallel reads and bounds stale results", async () => {
  let now = 0, offline = false;
  const calls = [];
  const handler = publicFeed(async options => {
    if (offline) throw new Error("private failure details");
    calls.push(options);
    return { items: [{ _id: options.category }, { _id: "shared" }] };
  }, () => now);
  async function request(method = "GET", url = "/api/discover") {
    const headers = {};
    const res = { setHeader(key,value) { headers[key] = value; }, end(data) { this.data = JSON.parse(data); } };
    await handler({ method, url }, res);
    return { status: res.statusCode, data: res.data, headers };
  }
  assert.equal((await request("POST")).status, 405);
  assert.equal((await request("GET", "/api/discover?query=x")).status, 400);
  assert.equal(calls.length, 0);
  const [a,b] = await Promise.all([request(),request()]);
  assert.deepEqual(a,b);
  assert.equal(a.status, 200);
  assert.equal(a.data.items.length, 18);
  assert.equal(calls.length, 17);
  assert(calls.every(input => Object.keys(input).join() === "category"));
  assert.deepEqual(await request(), a);
  assert.equal(calls.length, 17);
  offline = true;
  now = 7 * 3600000;
  assert.equal((await request()).status, 200);
  now = 25 * 3600000;
  const failure = await request();
  assert.equal(failure.status, 503);
  assert.equal(failure.headers["Cache-Control"], "no-store");
  assert(!JSON.stringify(failure).includes("private"));
});

test("viewer searches titles and resolves videos outside the feed with bounded inputs", async () => {
  let now = 0;
  const calls = [];
  const handler = publicSearch(async input => {
    calls.push(input);
    if (input.query === "offline") throw new Error("private details");
    if (input.query === "quota") return { unavailable:true };
    return {items:input.id ? [{_id:input.id}] : [],next:"hidden"};
  }, () => now);
  const headers = {"x-streamsphere":"1","sec-fetch-site":"same-origin"};
  async function ask(params, method="GET", requestHeaders=headers) {
    const res = { setHeader() {}, end(text) { this.body=JSON.parse(text); } };
    await handler({url:"/api/search?"+params,method,headers:requestHeaders},res);
    return res;
  }
  assert.equal((await ask("q=test","POST")).statusCode,405);
  assert.equal((await ask("q=test","GET",{})).statusCode,403);
  assert.equal((await ask("q=test","GET",{...headers,"sec-fetch-site":"cross-site"})).statusCode,403);
  for (const input of ["q=", "q=%20", "q=a&q=b","q=a&id=abcdefghijk","token=abc","id=123","q="+"x".repeat(101)]) {
    assert.equal((await ask(input)).statusCode,400);
  }
  assert.equal(calls.length,0);
  assert.deepEqual((await ask("q="+encodeURIComponent("  फिल्म  & Trailer "))).body,{items:[]});
  assert.deepEqual((await ask("id=abcdefghijk")).body,{items:[{_id:"abcdefghijk"}]});
  assert.deepEqual(calls,[{query:"फिल्म & Trailer"},{id:"abcdefghijk"}]);
  assert.equal((await ask("q=quota")).statusCode,503);
  assert.equal((await ask("q=offline")).body.error,"YouTube search is temporarily unavailable.");
  for (let i=0;i<9;i++) assert.equal((await ask("q=test")).statusCode,200);
  assert.equal((await ask("q=test")).statusCode,429);
  now=61000;
  assert.equal((await ask("q=test")).statusCode,200);
});

test("discovery transport refuses foreign hosts and other Google services before making requests", () => {
  for (const target of ["https://invalid.example/youtube/v3/videos", "https://www.googleapis.com/drive/v3/files",
    "http://www.googleapis.com/youtube/v3/search"]) {
    assert.throws(() => fetchYouTube(new URL(target), {}), /Unexpected discovery endpoint/);
  }
});

test("India discovery stays server-side, filters blocked content and reuses cached pages", async () => {
  process.env.YOUTUBE_API_KEY = randomUUID();
  const calls = [];
  const video = { id:"abcdefghijk",status:{embeddable:true, privacyStatus:"public",uploadStatus:"processed"},
    snippet:{title:"Sample",channelTitle:"Fixture",thumbnails:{medium:{url:"https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg"}}} };
  let now = 0;
  const discover = youtubeService(async (url,opts) => {
    calls.push({url,opts});
    if (url.pathname.endsWith("/search")) return Response.json({items:[{id:{videoId:video.id}}],nextPageToken:"more"});
    return Response.json({items:[video,{...video,status:{...video.status,embeddable:false}},
      {...video,status:{...video.status,privacyStatus:"private"}},
      {...video,contentDetails:{regionRestriction:{blocked:["IN"]}}}]});
  },()=>now);
  const options = {language:"hi",category:"Education",query:"geometry"};
  const [first, second] = await Promise.all([discover(options),discover(options)]);
  assert.deepEqual(first,second); assert.equal(first.items.length,1);
  assert.equal(first.next,"more"); assert.equal(calls.length,2);
  const {url,opts} = calls[0];
  assert.equal(url.searchParams.get("relevanceLanguage"),"hi");
  assert.equal(url.searchParams.get("regionCode"),"IN");
  assert.equal(url.searchParams.get("videoEmbeddable"),"true");
  assert.equal(url.searchParams.get("videoCategoryId"),"27");
  assert(!url.href.includes(process.env.YOUTUBE_API_KEY));
  assert(opts.headers["x-goog-api-key"]===process.env.YOUTUBE_API_KEY);
  assert(!("views" in first.items[0]));
  await discover(options);assert.equal(calls.length,2);
  now += 600001;
  await discover(options);assert.equal(calls.length,4);
  await discover({language:"en",token:"more"});
  assert.equal(calls[4].url.searchParams.get("pageToken"),"more");
  await discover();
  assert.equal(calls.at(-1).url.searchParams.get("chart"),"mostPopular");
  await assert.rejects(discover({language:"xx"}),{statusCode:400});
});

test("quota cooldown, provider failure and missing key do not block native browsing", async () => {
  let requests = 0;
  process.env.YOUTUBE_API_KEY=randomUUID();
  const service = youtubeService(async()=>{requests++;return new Response("",{status:403});});
  assert((await service()).unavailable);
  assert((await service({query:"different"})).unavailable);
  assert.equal(requests,1);
  assert((await youtubeService(async()=>{throw new Error("offline");})()).unavailable);
  delete process.env.YOUTUBE_API_KEY;
  assert((await service()).disabled);
});

test("mixed homepage interleaves Indian charts with action search, reuses requests and removes duplicates",async () => {
  process.env.YOUTUBE_API_KEY = randomUUID();
  const calls = [];
  const sample = id => ({ id, status:{privacyStatus:"public",embeddable:true,uploadStatus:"processed"},
    snippet:{title:"Sample",channelTitle:"Sample channel",thumbnails:{medium:{url:"https://i.ytimg.com/vi/"+id+"/mqdefault.jpg"}}},
    contentDetails:{definition:id === "action00001" ? "hd" : "sd"} });
  const get = youtubeService(async url => {
    calls.push(url);
    const params = url.searchParams;
    if (url.pathname.endsWith("/search")) return Response.json({items:[{id:{videoId:"action00001"}}]});
    if (params.has("id")) return Response.json({items:[sample("action00001")]});
    const topic = params.get("videoCategoryId") || "00";
    return Response.json({items:[sample("subject00"+topic),sample("repeated001")],nextPageToken:"next"+topic});
  });
  const page = await get({mix:"1"});
  assert.deepEqual(page.items.slice(0,5).map(item=>item.category), ["Music","Action","Entertainment","Sports","Gaming"]);
  assert.deepEqual(page.items.slice(0,2).map(item=>item.definition),["sd","hd"]);
  assert.equal(page.items.length,7);
  assert.equal(new Set(page.items.map(item=>item._id)).size,7);
  assert.equal(page.next,"next00");
  const search = calls.find(url=>url.pathname.endsWith("/search"));
  assert.equal(search.searchParams.get("regionCode"),"IN");
  assert.equal(search.searchParams.get("q"),"action movie trailer");
  assert.equal(search.searchParams.get("videoSyndicated"),"true");
  assert(!search.searchParams.has("videoDefinition"));
  const count=calls.length;
  await get({mix:"1"}); await get({category:"Music"});
  assert.equal(calls.length,count);
  await get({mix:"1",token:page.next});
  assert.equal(calls.length,count+1);
  assert.equal(calls.at(-1).searchParams.get("pageToken"),"next00");
  delete process.env.YOUTUBE_API_KEY;
  assert((await get({mix:"1"})).disabled);
});

test("category search recovers from missing charts and a failing topic cannot empty the mixed feed",async () => {
  process.env.YOUTUBE_API_KEY=randomUUID();
  const calls=[];
  const get=youtubeService(async url=>{
    const p=url.searchParams;
    calls.push(p);
    if (p.get("videoCategoryId")==="10") throw Error("provider offline");
    if (p.get("chart") && p.get("videoCategoryId")==="19") return Response.json(
      {error:{errors:[{reason:"notFound"}]}},{status:404});
    if (p.get("chart") && p.get("videoCategoryId")==="24") return Response.json(
      {error:{errors:[{reason:"videoChartNotFound"}]}},{status:400});
    if (p.has("q")) return Response.json({items:[{id:{videoId:"sample00000"}}]});
    return Response.json({items:[{id:"sample00000",snippet:{title:"Example",thumbnails:{medium:{url:"https://i.ytimg.com/vi/sample00000/mqdefault.jpg"}}},
      status:{privacyStatus:"public",embeddable:true,uploadStatus:"processed"}}]});
  });
  const entertainment=await get({category:"Entertainment"});
  assert.equal(entertainment.items.length,1);
  assert.equal(calls[1].get("videoCategoryId"),"24");
  assert.equal(calls[1].get("safeSearch"),"strict");
  const travel=await get({category:"Travel"});
  assert.equal(travel.items.length,1);
  assert(calls.some(p=>p.get("videoCategoryId")==="19"&&p.has("q")));
  const mix=await get({mix:"1"});
  assert.equal(mix.items.length,1);
  assert(!mix.unavailable);
  await assert.rejects(get({category:"Not a category"}),{statusCode:400});
  delete process.env.YOUTUBE_API_KEY;
});

test("live discovery returns only active, embeddable streams even when search finds replays", async () => {
  process.env.YOUTUBE_API_KEY=randomUUID();
  const rows=["live","upcoming","none"].map((liveBroadcastContent,i)=>({
    id:"sample0000"+i, snippet:{title:"Live",liveBroadcastContent,thumbnails:{medium:{url:"https://i.ytimg.com/test.jpg"}}},
    status:{privacyStatus:"public",embeddable:true,uploadStatus:i===1?"processed":"uploaded"},
  }));
  const load=youtubeService(async url=>{
    if(url.pathname.endsWith("/search")){
      assert.equal(url.searchParams.get("q"),"cricket live");
      return Response.json({items:rows.map(item=>({id:{videoId:item.id}}))});
    }
    return Response.json({items:rows});
  });
  const result=await load({category:"Live",query:"cricket"});
  assert.deepEqual(result.items.map(item=>item._id),[rows[0].id]);
  assert.equal((await load({id:rows[0].id})).items.length,1);
  assert.equal((await load({id:rows[2].id})).items.length,0);
  delete process.env.YOUTUBE_API_KEY;
});

test("Razorpay test mode with loopback API and provider simulator",async t=>{
  const {request, origin} = await fixture(t);
  const form = new FormData();
  const password = randomUUID();
  for(const [field,value] of Object.entries({username:"sandbox",fullname:"QA",email:"sandbox@example.test",password})) form.set(field,value);
  form.set("avatar",new Blob([png],{type:"image/png"}),"a.png");
  const user=(await request("POST","users/register",201,form)).data;
  const {cookie}=await request("POST","users/login",200,{username:"sandbox",password});
  const base = "payments/";
  const post = (path,data,status=200)=>request("POST",base+path,status,data,cookie);
  const status = async ()=>(await request("GET",base+"status",200,null,cookie)).data;
  const secret=randomUUID(), webhook=randomUUID();
  Object.assign(process.env,{APP_ENV:"test",RAZORPAY_TEST_ENABLED:"true",RAZORPAY_KEY_ID:"rzp_test_fixture",
    RAZORPAY_KEY_SECRET:secret,RAZORPAY_WEBHOOK_SECRET:webhook,RAZORPAY_TEST_USERS:user._id,RAZORPAY_TEST_AMOUNT_PAISE:"49500"});
  const local=globalThis.fetch;
  let orders=0, payment;
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    if(String(url).startsWith("http://127.0.0.1:"))return local(url,init);
    assert(String(url).startsWith("https://api.razorpay.com/v1/"));
    if(url.endsWith("/orders")){
      orders++;
      const payload=JSON.parse(init.body);
      assert.equal(payload.amount,[49500,49500,3900,7900][orders-1]);assert.equal(payload.currency,"INR");
      return Response.json({...payload,id:"order_fixture"+orders});
    }
    return Response.json(url.endsWith("/payments")?{items:payment?[payment]:[]}:payment);
  });
  const hmac=(value,key)=>createHmac("sha256",key).update(value).digest("hex");
  const orderId="order_fixture1", paymentId="pay_fixture1";
  const event=(id,name="payment.captured",valid=true)=>{
    const body={event:name,payload:{payment:{entity:{id:paymentId,order_id:orderId}}}};
    return request("POST","payments/webhook",valid?200:400,body,"",{
      "x-razorpay-event-id":id,"x-razorpay-signature":hmac(JSON.stringify(body),valid?webhook:secret),
    });
  };
  await t.test("authentication, environment gates, price and duplicate order prevention",async()=>{
    await request("POST","payments/checkout",401,{});
    process.env.APP_ENV="production";assert.equal(settings(),null);
    await post("checkout",{},404);process.env.APP_ENV="test";
    const a=(await post("checkout",{amount:1})).data;
    assert.equal(a.amount,49500);
    assert.equal((await post("checkout",{})).data.orderId,a.orderId);
    assert.equal(orders,1);
  });
  await t.test("cancel, failure and invalid signatures cannot grant access",async()=>{
    assert.equal((await post("cancel",{orderId})).data.state,"cancelled");
    await post("verify",{orderId,paymentId,signature:"invalid"},400);
    await event("bad","payment.captured",false);
    payment={id:paymentId,order_id:orderId,currency:"INR",amount:49500,status:"failed",created_at:Math.floor(Date.now()/1000)};
    await event("failed","payment.failed");
    assert.equal((await status()).items[0].state,"failed");
    assert(!(await status()).entitled);
  });
  await t.test("signature plus verified capture grants, mismatched amount rejected",async()=>{
    payment.status="captured";payment.captured=true;
    const data={orderId,paymentId,signature:hmac(orderId+"|"+paymentId,secret)};
    payment.amount=1;
    await post("verify",data,409);assert(!(await status()).entitled);
    payment.amount=49500;
    assert((await post("verify",data)).data.entitled);
    await post("checkout",{},409);
    assert.equal(orders,1);
  });
  await t.test("raw webhook replay, delayed events, partial refund and terminal revocation",async()=>{
    await event("captured");
    assert((await event("captured")).data.duplicate);
    assert.equal(await PaymentEvent.countDocuments({externalId:"captured"}),1);
    await event("late","payment.failed");
    assert((await status()).entitled);
    payment.amount_refunded=100;
    await event("refund","refund.processed");
    assert(!(await status()).entitled);
    payment.amount_refunded=0;
    await event("stale");assert(!(await status()).entitled);
  });
  await t.test("reconcile missing callback and expire a fixed test pass",async()=>{
    payment=null;
    const next=(await post("checkout",{})).data;
    payment={id:"pay_fixture2",order_id:next.orderId,currency:"INR",amount:49500,status:"captured",captured:true,created_at:Math.floor(Date.now()/1000)};
    assert((await post("reconcile",{orderId:next.orderId})).data.entitled);
    const row=await Payment.findOne({orderId:next.orderId});
    assert(!entitled(row,row.expiresAt.getTime()));
    await Payment.updateOne({_id:row._id},{$set:{expiresAt:new Date(0)}});
    await reconcileDue();
    assert(!(await status()).entitled);
    assert.equal((await status()).items.length,2);
  });
  await t.test("plan amounts come from the server and an open order cannot change tiers",async()=>{
    payment=null;
    // Start the second purchase journey in the next rate-limit window.
    const now = Date.now;
    t.mock.method(Date, "now", () => now() + 61000);
    await post("checkout",{planId:"free"},400);
    await post("checkout",{planId:"unknown"},400);
    const plus=(await post("checkout",{planId:"plus",amount:1})).data;
    assert.equal(plus.amount,3900);
    assert.equal((await status()).openOrder.planId,"plus");
    assert.equal((await status()).activePlan,"free");
    await request("GET","payments/export",403,null,cookie);
    assert.equal((await post("checkout",{planId:"plus"})).data.orderId,plus.orderId);
    await post("checkout",{planId:"pro"},409);
    payment={id:"pay_fixture3",order_id:plus.orderId,currency:"INR",amount:3900,status:"authorized",
      created_at:Math.floor(Date.now()/1000)};
    const proof = { orderId:plus.orderId,paymentId:payment.id,signature:hmac(plus.orderId+"|"+payment.id,secret) };
    assert.equal((await post("verify",proof)).data.entitled,false);
    payment.status="captured"; payment.captured=true;
    const expiry=(await post("verify",proof)).data.expiresAt;
    payment.created_at++;
    assert.equal((await post("verify",proof)).data.expiresAt,expiry);
    assert.equal((await status()).activePlan,"plus");
    assert.equal((await post("cancel",{orderId:plus.orderId})).data.entitled,true);
    await post("checkout",{planId:"pro"},409);
    await Video.collection.insertMany(Array.from({length:29},(_,i)=>({
      owner:i===28 ? null : new Types.ObjectId(user._id),isPublished:i!==27, views:i,
      title:"=unsafe",createdAt:new Date()
    })));
    const csv = async () => {
      const result = await local(origin+"/api/v1/payments/export",{headers:{cookie}});
      assert.equal(result.status,200);
      const lines=(await result.text()).trim().split("\r\n");
      assert.equal(lines.shift(),"video_id,uploaded_utc,views");
      return lines.map(line=>Number(line.split(",")[2]));
    };
    assert.deepEqual(await csv(),Array.from({length:25},(_,i)=>26-i));
    payment.status="refunded";
    await post("reconcile",{orderId:plus.orderId});
    payment=null;
    assert.equal((await status()).activePlan,"free");
    await request("GET","payments/export",403,null,cookie);
    const pro = (await post("checkout",{planId:"pro",amount:0})).data;
    assert.equal(pro.amount,7900);
    payment={id:"pay_fixture4",order_id:pro.orderId,currency:"INR",amount:7900,status:"captured",
      captured:true,created_at:Math.floor(Date.now()/1000)};
    await post("reconcile",{orderId:pro.orderId});
    assert.equal((await status()).activePlan,"pro");
    assert.equal((await csv()).length,27);
    await Payment.updateOne({orderId:pro.orderId},{$set:{expiresAt:new Date(0)}});
    assert.equal((await status()).activePlan,"free");
    await request("GET","payments/export",403,null,cookie);
  });
});
