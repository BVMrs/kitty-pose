// Real face frames (committed clips) x real HaGRID hands through the real chooser: stale commits, fix effect, path dependence.
// usage: node sim.mjs <variant dir (variants.mjs)> <HaGRID annotations/test dir>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const load = (f) => import(path.resolve(f));
const [vdir, adir] = process.argv.slice(2);
const M = await load(`${root}/memes.js`), P = await load(`${vdir}/probe.mjs`), F = await load(`${vdir}/fixed.mjs`);
const { findDumps, frameFeatures } = await load(`${root}/demo/face-trace.js`);
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const ASP = 0.75;
const clips = findDumps([`${root}/test/fixtures/face`]).map(({ dump }) => dump.frames.map((fr) => frameFeatures(dump, { ...fr, hands: [] })).filter((f) => f.face));
const CLASSES = ["like", "call", "fist", "one", "palm"];
const hands = {};
for (const c of CLASSES) {
  const j = JSON.parse(fs.readFileSync(`${adir}/${c}.json`));
  const all = Object.values(j).filter((e) => e.labels.length === 1 && e.hand_landmarks?.[0]?.length === 21).map((e) => e.hand_landmarks[0].map(([x, y]) => ({ x, y })));
  hands[c] = Array.from({ length: 400 }, () => all[Math.floor(rnd() * all.length)]);
}
const HANDKEYS = ["thumbsUp", "pointing", "openPalm", "twoPalms", "fist", "shaka", "handAtChin", "handsUp", "anyHand"];
// hand-only features (no face passed: the two datasets share no coordinates, so chin / hands-up are not modelled)
const hf = (h, sigma) => {
  if (h && sigma) { const s = Math.hypot((h[0].x - h[9].x) * ASP, h[0].y - h[9].y) * sigma; h = h.map((p) => ({ x: p.x + gauss() * s / ASP, y: p.y + gauss() * s })); }
  const o = M.handFeatures(h ? [h] : [], undefined, ASP);
  return Object.fromEntries(HANDKEYS.map((k) => [k, o[k]]));
};
console.log("face frames per clip", clips.map((c) => c.length).join(" "), "| hands per class 400 of", CLASSES.join(","));

// A. held hand + looping face clip, 20 s at 30 fps
for (const sigma of [0, 0.02, 0.04]) {
  let runs = 0, sw = 0, stale = 0, staleRuns = 0, swF = 0, diff = 0, frames = 0, okM = 0, okF = 0;
  for (const cls of ["none", ...CLASSES]) for (let i = 0; i < (cls === "none" ? 3 : 100); i++) {
    const clip = clips[i % clips.length], h = cls === "none" ? null : hands[cls][i], off = Math.floor(rnd() * clip.length);
    const p = P.createChooser(), x = F.createChooser(), ref = M.createChooser(), clean = hf(h, 0);
    for (let k = 0; k < 600; k++) {
      const f = { ...clip[(k + off) % clip.length], ...hf(h, sigma) }, t = k * 1000 / 30;
      sw += p.step(f, t); swF += x.step(f, t); diff += p.current !== x.current; frames++;
      ref.step({ ...clip[(k + off) % clip.length], ...clean }, t); okM += p.current === ref.current; okF += x.current === ref.current;
    }
    runs++; stale += p.stale || 0; staleRuns += !!p.stale;
  }
  console.log(`A sigma=${sigma}: runs ${runs}, switches master ${sw} fixed ${swF}, stale commits ${stale} (${(100 * stale / sw).toFixed(1)} %) in ${staleRuns} runs, frames showing another meme under the fix ${(100 * diff / frames).toFixed(2)} %; frames matching the noise-free run: master ${(100 * okM / frames).toFixed(2)} %, fixed ${(100 * okF / frames).toFixed(2)} %`);
}

if (process.argv[4] === "A") process.exit(0);
// B. does a held pose show the same meme whatever was held before?
const target = [], prevs = [];
const faces = clips.flatMap((c) => c.filter((_, i) => i % 10 === 0));
const pose = (cls) => ({ ...faces[Math.floor(rnd() * faces.length)], ...hf(cls === "none" ? null : hands[cls][Math.floor(rnd() * 400)], 0) });
for (const c of ["none", ...CLASSES]) for (let i = 0; i < 500; i++) target.push([c, pose(c)]);
for (const c of ["none", ...CLASSES]) for (let i = 0; i < 8; i++) prevs.push(pose(c));
for (const [name, Mod] of [["master", M], ["fixed", F]]) {
  const by = {}, pairs = {};
  for (const [cls, f] of target) {
    const ends = new Set();
    for (const pr of prevs) {
      const c = Mod.createChooser(); let t = 0;
      for (let k = 0; k < 45; k++) c.step(pr, t += 33);
      for (let k = 0; k < 90; k++) c.step(f, t += 33);
      ends.add(c.current);
    }
    (by[cls] ??= [0, 0]); by[cls][0] += ends.size > 1; by[cls][1]++;
    if (ends.size > 1) { const key = [...ends].sort().join("/"); pairs[key] = (pairs[key] || 0) + 1; }
  }
  const tot = Object.values(by).reduce((a, [n]) => a + n, 0);
  console.log(`B ${name}: end meme depends on the previous pose for ${tot}/${target.length} held poses (${(100 * tot / target.length).toFixed(1)} %);`,
    Object.entries(by).map(([k, [n, d]]) => `${k} ${(100 * n / d).toFixed(0)}%`).join(" "));
  console.log("   sets:", Object.entries(pairs).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} ${n}`).join(", "));
}
