// Replace the y-only thumbs-up test by a cone test (thumb 2->4 within THETA of straight up, length >= .35*size).
// Reports like recall by tilt and the fire rate of thumbsUp on every other HaGRID class (user-agnostic, true aspect).
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path"; import { homedir } from "node:os";
const base = join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2/annotations/test");
const sdir = new URL("../exact-aspect-slices/sizes/", import.meta.url).pathname;
const cur = (await import("../../memes.js")).handFeatures, pat = (await import("./memes-angle.js")).handFeatures;
const known = {}; for (const c of ["like","call","fist","one","palm","stop"]) for (const it of JSON.parse(readFileSync(`${sdir}/${c}.json`)).items) { const [w,h]=it.orient>=5?[it.h,it.w]:[it.w,it.h]; known[it.id]=w/h; }
// other classes lack true aspect: use 0.75 (72% of images are 3:4 portrait per image-aspect-recall) as a stand-in
const load = (cls) => { const j = JSON.parse(readFileSync(join(base, cls + ".json"), "utf8")), o = [];
  for (const id in j) { const e = j[id]; if (e.labels?.length !== 1 || e.labels[0] !== cls) continue; const h = (e.hand_landmarks||[])[0]; if (h?.length===21) o.push({ h: h.map(([x,y])=>({x,y})), a: known[id] ?? 0.75 }); } return o; };
const rot = (h,a,deg)=>{const r=deg*Math.PI/180,c=Math.cos(r),s=Math.sin(r),w=h[0];return h.map(p=>{const dx=(p.x-w.x)*a,dy=p.y-w.y;return{x:w.x+(dx*c-dy*s)/a,y:w.y+dx*s+dy*c};});};
const like = load("like"), classes = readdirSync(base).map(f=>f.replace(".json","")).filter(c=>c!=="like");
const others = {}; for (const c of classes) others[c] = load(c);
const rate = (L, fn) => L.length ? L.filter(fn).length / L.length : NaN;
console.log("like recall by tilt (deg): cur | cone 30,45,60 deg");
const thetas = [30,45,60];
for (const d of [-90,-75,-60,-45,-30,0,30,45,60,75,90]) {
  const row = [rate(like, x=>cur([rot(x.h,x.a,d)],undefined,x.a).thumbsUp)];
  for (const t of thetas) { globalThis.THETA = t*Math.PI/180; row.push(rate(like, x=>pat([rot(x.h,x.a,d)],undefined,x.a).thumbsUp)); }
  console.log(String(d).padStart(4), row.map(v=>v.toFixed(2)).join("  "));
}
console.log("\nupright thumbsUp fires on other classes (all 33 non-like classes pooled, no_gesture & look-alikes included):");
const all = Object.values(others).flat();
console.log("cur", (rate(all,x=>cur([x.h],undefined,x.a).thumbsUp)*100).toFixed(2)+"%", "n", all.length);
for (const t of [30,45,60,80]) { globalThis.THETA = t*Math.PI/180; console.log("cone", t, (rate(all,x=>pat([x.h],undefined,x.a).thumbsUp)*100).toFixed(2)+"%");
  if (t===60||t===45) { const top = Object.entries(others).map(([c,L])=>[c,rate(L,x=>pat([x.h],undefined,x.a).thumbsUp)]).sort((a,b)=>b[1]-a[1]).slice(0,4); console.log("   top:", top.map(([c,v])=>c+" "+(v*100).toFixed(1)+"%").join(", ")); } }
globalThis.THETA = 0.8; const topc = Object.entries(others).map(([c,L])=>[c,rate(L,x=>cur([x.h],undefined,x.a).thumbsUp)]).sort((a,b)=>b[1]-a[1]).slice(0,4); console.log("cur top:", topc.map(([c,v])=>c+" "+(v*100).toFixed(1)+"%").join(", "));
