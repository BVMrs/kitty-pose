// Wizard (twoPalms) reachability on real HaGRID hands, true image aspect. A pair of hands is drawn from the palm and/or stop
// class (random pairing, different images); twoPalms needs both to pass openPalm. Also: how many pairs show 'wizard' vs 'stop'.
// Usage: node lab/wizard/sim.mjs  (HAGRID_DIR optional)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const { handFeatures } = await import(process.env.PATCH ? "../per-user/memes-shaka2.js" : "../../memes.js");
const base = join(process.env.HAGRID_DIR || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2"), "annotations", "test");
const sdir = new URL("../exact-aspect-slices/sizes/", import.meta.url).pathname;
const known = {};
for (const cls of ["palm", "stop"]) for (const it of JSON.parse(readFileSync(`${sdir}/${cls}.json`)).items) { const [w, h] = it.orient >= 5 ? [it.h, it.w] : [it.w, it.h]; known[it.id] = w / h; }
const load = (cls) => { const j = JSON.parse(readFileSync(join(base, cls + ".json"), "utf8")), o = [];
  for (const id in j) { const e = j[id], h = (e.hand_landmarks || [])[0]; if (known[id] && e.labels?.length === 1 && e.labels[0] === cls && h?.length === 21) o.push({ h: h.map(([x, y]) => ({ x, y })), a: known[id], u: e.user_id }); }
  return o; };
const D = { palm: load("palm"), stop: load("stop") };
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const face = []; face[10] = { x: .5, y: .1 }; face[152] = { x: .5, y: .4 }; // hands below the forehead
const single = (x) => handFeatures([x.h], undefined, x.a).openPalm;
for (const c of ["palm", "stop"]) console.log(`${c}: n=${D[c].length} single-hand openPalm ${(D[c].filter(single).length / D[c].length).toFixed(3)}`);
const N = 20000;
for (const [A, B] of [["palm", "palm"], ["stop", "stop"], ["palm", "stop"]]) {
  let tp = 0, one = 0, none = 0;
  for (let i = 0; i < N; i++) {
    const x = D[A][Math.floor(rnd() * D[A].length)], y = D[B][Math.floor(rnd() * D[B].length)];
    // the app passes one aspect (video w/h); use the first image's aspect, rescale nothing: hands are independent, so evaluate each at its own aspect
    const p1 = handFeatures([x.h], undefined, x.a).openPalm, p2 = handFeatures([y.h], undefined, y.a).openPalm;
    if (p1 && p2) tp++; else if (p1 || p2) one++; else none++;
  }
  console.log(`${A}+${B}: twoPalms ${(100 * tp / N).toFixed(1)}%  one palm only ${(100 * one / N).toFixed(1)}%  neither ${(100 * none / N).toFixed(1)}%`);
}
