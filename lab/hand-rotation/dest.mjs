// What does a tilted thumbs-up become? Real 'like' hands rotated, real handFeatures.
import { readFileSync } from "node:fs"; import { join } from "node:path"; import { homedir } from "node:os";
import { handFeatures } from "../../memes.js";
const base = join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2/annotations/test");
const sdir = new URL("../exact-aspect-slices/sizes/", import.meta.url).pathname;
const known = {}; for (const it of JSON.parse(readFileSync(`${sdir}/like.json`)).items) { const [w,h]=it.orient>=5?[it.h,it.w]:[it.w,it.h]; known[it.id]=w/h; }
const j = JSON.parse(readFileSync(join(base,"like.json"),"utf8")), L=[];
for (const id in j) { const e=j[id],h=(e.hand_landmarks||[])[0]; if (known[id]&&e.labels?.length===1&&h?.length===21) L.push({h:h.map(([x,y])=>({x,y})),a:known[id]}); }
const rot=(h,a,deg)=>{const r=deg*Math.PI/180,c=Math.cos(r),s=Math.sin(r),w=h[0];return h.map(p=>{const dx=(p.x-w.x)*a,dy=p.y-w.y;return{x:w.x+(dx*c-dy*s)/a,y:w.y+dx*s+dy*c};});};
for (const d of [0,45,60,90,135,180]) { const c={}; for (const x of L) { const f=handFeatures([rot(x.h,x.a,d)],undefined,x.a); const k=["thumbsUp","shaka","fist","pointing","openPalm"].find(g=>f[g])||"none"; c[k]=(c[k]||0)+1; }
  console.log(String(d).padStart(4), Object.entries(c).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${(100*v/L.length).toFixed(0)}%`).join(", ")); }
