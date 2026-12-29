// Local, original, silent Canvas recordings. Run from Backend with Chrome installed.
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import { lessons } from "../../Frontend/Video Watching Platform/src/services/lessons.js";

// Rebuild in a scratch directory. Promote only inspected clips to the catalog.
const output = new URL("../node_modules/.cache/lessons-" + Date.now() + "/", import.meta.url);
console.log("Render folder", output.pathname.split("/").at(-2));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--disable-background-timer-throttling"] });
try {
  const page = await browser.newPage();
  await page.route("https://render.invalid/**", route => route.fulfill({ contentType: "text/html", body: "<title>Motion Lab</title>" }));
  await page.goto("https://render.invalid/");
  for (const item of lessons.filter(row => !process.argv[2] || row._id === "original-" + process.argv[2])) {
    const { bytes, jpg } = await page.evaluate(async lesson => {
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = 540;
      const c = canvas.getContext("2d");
      const { sin, cos, PI, sqrt } = Math, turn = 2 * PI;
      const ink = (offset, light = 72, alpha = 1) => "hsla(" + (lesson.hue + offset) + ",90%," + light + "%," + alpha + ")";
      function dot(x,y,r,color) {
        c.beginPath(); c.arc(x,y,r,0,turn); c.fillStyle = color; c.fill();
      }
      function path(n, point, color, width = 3) {
        c.beginPath();
        for (let i = 0; i <= n; i++) c.lineTo(...point(i / n));
        c.strokeStyle = color; c.lineWidth = width; c.stroke();
      }
      function label(content,x,y,size,color = "#fafcff") {
        c.fillStyle = color; c.font = "bold " + size + "px Segoe UI, sans-serif"; c.fillText(content,x,y);
      }
      function frame(t) {
        const bg = c.createRadialGradient(620,170,5,450,260,620);
        bg.addColorStop(0,ink(4,23)); bg.addColorStop(1,"#090c1e");
        c.fillStyle = bg; c.fillRect(0,0,960,540);
        for (let x = 15; x < 960; x += 28) for (let y = 10; y < 540; y += 28) dot(x,y,1,ink(10,90,.14));
        label("STREAMSPHERE    /    MOTION LAB     " + String(lesson.number).padStart(2,"0"),38,49,17,ink(4,84));
        label(lesson.title,36,102,42);
        c.save(); c.translate(480,295); c.lineCap = "round";
        const a = t * turn, bright = ink(0), alt = ink(86,76);
        switch (lesson.number) {
          case 1:
            for (let i = 0; i < 24; i++) path(440,u=>[-460+920*u,105*sin(u*turn*(2+4*t)-a*3+i*.09)*sin(PI*u)+i*2-24],ink(i*3,70,.68),2);
            break;
          case 2: {
            const ellipse = v => [320*cos(v),146*sin(v)];
            path(360,u=>ellipse(u*turn),ink(0,76,.5));
            dot(-sqrt(320**2-146**2),0,26,"#ffe798");
            let E = a;
            for (let i = 0; i < 10; i++) E = a - sqrt(1-(146/320)**2)*sin(E);
            const [x,y] = ellipse(E);
            dot(x,y,21,bright); dot(x-5,y-5,9,"white");
            break;
          }
          case 3:
            for (let i = 0; i < 550*t; i++) {
              const r = 7*sqrt(i), theta = PI*(3-sqrt(5))*i;
              dot(r*cos(theta),r*sin(theta),5,ink(i*.23,50+i%20));
            }
            break;
          case 4: {
            const bounce = u => {
              let y = 275, time = u*4, g = 630;
              for (let i=0;i<15;i++) {
                const half = sqrt(2*y/g);
                if (time < 2*half) return [-420+840*u,124-y+g*(time-half)**2/2];
                time -= 2*half; y *= .48;
              }
              return [-420+840*u,124];
            };
            path(440,bounce,ink(90,70,.5));path(340,u=>bounce(t*u),alt,5);
            dot(...bounce(t),20,bright);path(1,u=>[u*920-460,145],bright);
            break;
          }
          case 5:
            for (let n=0;n<3;n++) path(440,u=>{
              const b = u*turn*3-a*3, x = 44*sin(b), y = 44*sin(b+a);
              return [-420+840*u,n===0?x-92:n===1?y+92:x+y];
            },[bright,alt,"white"][n],n===2?5:2);
            break;
          case 6:
          case 12:
            for(let i=0;i<8;i++) path(500,u=>{
              const b=turn*u*t, r=156*cos(5*b+i*.065);
              return lesson.number===6 ? [r*cos(b),r*sin(b)] : [294*sin(3*b+i*.04),146*sin(2*b)];
            },ink(9*i,70,.75),3);
            break;
          case 7: {
            const sample = u=>[-420+840*u,96*sin(turn*u*4)+40*cos(turn*u*9)];
            path(420,sample,ink(35,75,.51));
            const total = 7+Math.floor(68*t);
            path(total,sample,alt);
            for(let i=0;i<=total;i++) dot(...sample(i/total),6,bright);
            break;
          }
          case 8:
            for(let i=0;i<9;i++){
              const l=120+i*22, theta=.34*sin(t*12*sqrt(980/l)), px=-364+i*91;
              const x=px+l*sin(theta), y=-150+l*cos(theta);
              path(1,u=>[px+u*(x-px),-150+u*(y+150)],ink(i*8,72,.7));
              dot(x,y,16,ink(i*9));
            }
            break;
          case 9: {
            const first = u=>[-372+u*372,120-u*408], second=u=>[372*u,-288+u*408];
            const lerp = (u,v)=>first(u).map((x,i)=>x+(second(u)[i]-x)*v);
            path(1,u=>lerp(t,u),alt); dot(...first(t),9,alt);dot(...second(t),9,alt);
            path(220,u=>lerp(u,u),ink(0,74,.5)); path(220,u=>lerp(t*u,t*u),bright,7);dot(...lerp(t,t),16,"white");
            break;
          }
          case 10:
            for(let i=0;i<14;i++){
              const r=14+((i*35+640*t)%490);
              path(120,u=>[cos(turn*u)*r,sin(turn*u)*r*.36],ink(i*7,75,1-r/520),6);
            }
            break;
          case 11: {
            const r=61, curve = u=>[-384+r*(2*turn*u-sin(2*turn*u)),r*cos(2*turn*u)];
            path(1,u=>[u*900-450,r],alt);
            path(340,u=>curve(t*u),alt,6);
            path(100,u=>[-384+r*2*a+r*cos(turn*u),r*sin(turn*u)],bright,4);dot(...curve(t),13,"white");
            break;
          }
        }
        c.restore();
        c.fillStyle="#070a1ce0";c.fillRect(0,470,960,70);
        label(lesson.description,36,512,22);
        c.fillStyle=bright;c.fillRect(0,535,960*t,5);
      }
      frame(.79);
      const jpg = canvas.toDataURL("image/jpeg",.9).split(",")[1];
      // Encode at deterministic timestamps. Recording wall-clock time can freeze a
      // lesson for seconds if the renderer is temporarily descheduled.
      const chunks = [];
      let failure;
      const encoder = new VideoEncoder({
        error: err => { failure = err; },
        output(chunk) {
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          chunks.push({ data, key: chunk.type === "key", time: Math.round(chunk.timestamp / 1000) });
        },
      });
      encoder.configure({codec:"vp8",width:960,height:540,bitrate:720000,framerate:24,latencyMode:"realtime"});
      for (let i = 0; i < 240; i++) {
        frame(i / 239);
        const image = new VideoFrame(canvas, { timestamp: Math.round(i * 1000000 / 24) });
        encoder.encode(image, { keyFrame: i % 24 === 0 });
        image.close();
        if (encoder.encodeQueueSize > 5) await encoder.flush();
      }
      await encoder.flush();
      encoder.close();
      if (failure || chunks.length !== 240) throw Error("Incomplete VP8 recording");

      // WebM with 1 ms timestamps, known duration and a cue for every 1 s cluster.
      const join = parts => {
        const data = new Uint8Array(parts.reduce((sum,p) => sum + p.length, 0));
        let offset = 0;
        for (const part of parts) { data.set(part,offset); offset += part.length; }
        return data;
      };
      const uint = (n, count = Math.max(1, Math.ceil(Math.log2(n + 1) / 8))) =>
        Uint8Array.from({ length: count }, (_,i) => Math.floor(n / 256 ** (count-i-1)) & 255);
      function element(id, ...values) {
        const body = join(values.map(value => typeof value === "number" ? uint(value) :
          typeof value === "string" ? new TextEncoder().encode(value) : value));
        let size = 1;
        while (body.length >= 2 ** (7 * size) - 1) size++;
        return join([uint(id), uint(body.length + 2 ** (size * 7),size), body]);
      }
      const header = element(0x1a45dfa3,element(0x4286,1),element(0x42f7,1),element(0x42f2,4),
        element(0x42f3,8),element(0x4282,"webm"),element(0x4287,4),element(0x4285,2));
      const duration = new Uint8Array(8);
      new DataView(duration.buffer).setFloat64(0,10000);
      const info = element(0x1549a966,element(0x2ad7b1,1000000),element(0x4489,duration),
        element(0x4d80,"StreamSphere"),element(0x5741,"Motion Lab"));
      const tracks = element(0x1654ae6b,element(0xae,element(0xd7,1),element(0x73c5,1),element(0x83,1),
        element(0x86,"V_VP8"),element(0x23e383,41666667),element(0xe0,element(0xb0,960),element(0xba,540))));
      const clusters = [], cues = [];
      const index = pos => element(0x114d9b74,element(0x4dbb,element(0x53ab,0x1c53bb6b),element(0x53ac,uint(pos,4))));
      let offset = index(0).length + info.length + tracks.length;
      for(let i=0;i<240;i+=24) {
        const start = chunks[i].time;
        if (!chunks[i].key || start !== i * 1000 / 24) throw Error("Invalid seek point");
        cues.push(element(0xbb,element(0xb3,start),element(0xb7,element(0xf7,1),element(0xf1,offset))));
        const blocks = chunks.slice(i,i+24).map(chunk => element(0xa3,[129],uint(chunk.time-start,2),
          [chunk.key ? 128 : 0],chunk.data));
        const cluster = element(0x1f43b675,element(0xe7,start),...blocks);
        clusters.push(cluster);
        offset += cluster.length;
      }
      const segment = element(0x18538067,index(offset),info,tracks,...clusters,element(0x1c53bb6b,...cues));
      const blob = new Blob([header,segment],{type:"video/webm"});
      const bytes = await new Promise(resolve => {
        const file = new FileReader();file.onload=()=>resolve(file.result.split(",")[1]);file.readAsDataURL(blob);
      });
      return { bytes, jpg };
    }, item);
    for (const [name,data] of [[item.thumbnail,jpg],[item.videoFile,bytes]]) {
      await writeFile(new URL(name.split("/").pop(), output), Buffer.from(data,"base64"), { flag:"wx" });
    }
    console.log(item.number, item.title);
  }
} finally {
  await browser.close();
}
