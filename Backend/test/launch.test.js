import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { fixture, png } from "./fixture.js";
import { youtubeService } from "../src/services/youtube.js";
import { Payment, PaymentEvent } from "../src/models/payment.model.js";
import { entitled, reconcileDue, settings } from "../src/services/razorpay.js";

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

test("Razorpay test mode with loopback API and provider simulator",async t=>{
  const {request} = await fixture(t);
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
      assert.equal(payload.amount,49500);assert.equal(payload.currency,"INR");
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
});
