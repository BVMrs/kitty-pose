// Mirror (left-right flip) metamorphic test of the real faceFeatures / handFeatures / MEMES / createChooser.
// usage: node lab/mirror-symmetry/run.mjs   (reads test/fixtures/face/*.dump.json.gz)
import fs from "node:fs"; import zlib from "node:zlib";
import { MEMES, faceFeatures, handFeatures, createChooser } from "../../memes.js";
const FD = "test/fixtures/face";
const swapName = (n) => n.replace(/Left$/, "\0").replace(/Right$/, "Left").replace(/\0$/, "Right");
const SWAP = { 33: 263, 263: 33, 234: 454, 454: 234 };
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const flipPt = (p) => ({ ...p, x: 1 - p.x });
const flipLm = (lm) => { const o = []; for (const k in lm) o[k] = flipPt(lm[SWAP[k] ?? k]); return o; };
const flipB = (b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [swapName(k), v]));
const flipHands = (hs) => hs.map((h) => h.map(flipPt));
const cmp = (fa, fb, ha, hb, stats, tag, tol = 1e-9) => {
  for (const m of MEMES) {
    const a = m.score({ ...fa, ...ha }), b = m.score({ ...fb, ...hb });
    if (Math.abs(a - b) > tol) { stats.bad++; stats.by[m.id] = (stats.by[m.id] || 0) + 1; if (stats.ex.length < 6) stats.ex.push(`${tag} ${m.id} ${a.toFixed(3)} vs ${b.toFixed(3)}`); }
    stats.n++;
  }
};
const S = () => ({ n: 0, bad: 0, by: {}, ex: [] });
const out = {};
// 1. real clips: every frame, face only
const clips = fs.readdirSync(FD).filter((f) => f.endsWith(".gz"));
for (const f of clips) {
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(`${FD}/${f}`)));
  const st = S(), ch1 = createChooser(), ch2 = createChooser(); let diff = 0, sw1 = 0;
  for (const fr of d.frames) {
    const b = Object.fromEntries(d.blendshapes.map((n, i) => [n, fr.b[i]]));
    const lm = []; d.landmarks.forEach((idx, i) => (lm[idx] = { x: fr.lm[i][0], y: fr.lm[i][1], z: fr.lm[i][2] }));
    for (let i = 0; i < 478; i++) lm[i] ??= { x: 0.5, y: 0.5, z: 0 };
    const A = faceFeatures(b, lm), B = faceFeatures(flipB(b), flipLm(lm));
    cmp(A, B, {}, {}, st, f);
    ch1.step({ ...A, ...handFeatures([], lm) }, fr.now); ch2.step({ ...B, ...handFeatures([], flipLm(lm)) }, fr.now);
    if (ch1.current !== ch2.current) diff++;
  }
  out[f] = { frames: d.frames.length, scoreCompares: st.n, mismatches: st.bad, by: st.by, chooserFramesDiffering: diff, ex: st.ex };
}
// 2. random sparse blendshape frames (200k), random head pose
const names = JSON.parse(zlib.gunzipSync(fs.readFileSync(`${FD}/${clips[0]}`))).blendshapes;
{ const st = S();
  for (let i = 0; i < 100000; i++) {
    const b = {}; for (const n of names) if (rnd() < 0.3) b[n] = rnd() ** 2;
    const roll = (rnd() - 0.5) * 80 * Math.PI / 180, yaw = (rnd() - 0.5) * 1.4;
    const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
    const c = 0.5, w = 0.2;
    lm[33] = { x: c - w * Math.cos(roll), y: 0.4 - w * Math.sin(roll) }; lm[263] = { x: c + w * Math.cos(roll), y: 0.4 + w * Math.sin(roll) };
    lm[234] = { x: 0.3, y: 0.5 }; lm[454] = { x: 0.7, y: 0.5 }; lm[1] = { x: 0.5 + yaw * 0.2, y: 0.5 };
    lm[10] = { x: 0.5, y: 0.2 }; lm[152] = { x: 0.5, y: 0.75 };
    cmp(faceFeatures(b, lm), faceFeatures(flipB(b), flipLm(lm)), {}, {}, st, "rand");
  }
  out.randomFace = { scoreCompares: st.n, mismatches: st.bad, by: st.by, ex: st.ex };
}
// 3. hands: synthetic, random finger subsets, rotation, position, 1-2 hands, at several aspects
{
  function hand(ext, at, s, rot) {
    const P = (dx, dy) => { const c = Math.cos(rot), si = Math.sin(rot); return { x: at.x + (dx * c - dy * si) * s, y: at.y + (dx * si + dy * c) * s, z: 0 }; };
    const h = [P(0, 0), P(-0.4, -0.3), P(-0.7, -0.6)];
    h.push(ext[0] ? P(-0.8, -1.0) : P(-0.4, -0.75), ext[0] ? P(-0.85, -1.4) : P(-0.1, -0.8));
    [-0.3, 0, 0.3, 0.55].forEach((x, f) => { h.push(P(x, -1.0), P(x, -1.4)); if (ext[f + 1]) h.push(P(x, -1.75), P(x, -2.05)); else h.push(P(x, -1.2), P(x, -0.95)); });
    return h;
  }
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 })); lm[10] = { x: 0.5, y: 0.3 }; lm[152] = { x: 0.5, y: 0.6 };
  const st = S(), pf = { n: 0, bad: 0, by: {} };
  for (let i = 0; i < 100000; i++) {
    const asp = [0.5625, 0.75, 1, 1.333, 1.778][i % 5];
    const nh = 1 + (rnd() < 0.3), hs = [];
    for (let k = 0; k < nh; k++) hs.push(hand([...Array(5)].map(() => rnd() < 0.5), { x: 0.2 + rnd() * 0.6, y: 0.3 + rnd() * 0.6 }, 0.05 + rnd() * 0.1, (rnd() - 0.5) * 1.2));
    const fl = flipHands(hs), A = handFeatures(hs, lm, asp), B = handFeatures(fl, flipLm(lm), asp);
    for (const k in A) { pf.n++; if (A[k] !== B[k] && Math.abs(A[k] - B[k]) > 1e-9) { pf.bad++; pf.by[k] = (pf.by[k] || 0) + 1; } }
    cmp({}, {}, A, B, st, "hand");
  }
  out.hands = { featureCompares: pf.n, featureMismatches: pf.bad, featBy: pf.by, scoreCompares: st.n, scoreMismatches: st.bad, by: st.by };
}
console.log(JSON.stringify(out, null, 1));
