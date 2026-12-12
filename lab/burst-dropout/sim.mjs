// Bursty hand-tracking dropouts through the real createChooser. A user holds a fist (fist-bump) for 20 s at 30 fps, neutral tracked face.
// Dropout = Gilbert-Elliott: hand missing in bursts of mean length L frames, long-run missing fraction r. Reports share of time the right meme is
// shown, and flicker (number of times the shown meme leaves 'fistbump' per minute held). Also a hold that must START during dropouts.
import { createChooser, handFeatures, faceFeatures } from "../../memes.js";
const hand = (() => { const h = []; for (let i = 0; i < 21; i++) h.push({ x: .5, y: .5 }); // fist: tips curled near wrist, thumb tucked
  const W = h[0] = { x: .5, y: .8 }; h[9] = { x: .5, y: .6 }; h[5] = { x: .45, y: .62 }; h[13] = { x: .55, y: .62 }; h[17] = { x: .6, y: .65 };
  for (const [pip, tip] of [[6, 8], [10, 12], [14, 16], [18, 20]]) { h[pip] = { x: h[pip - 1].x, y: .62 }; h[tip] = { x: h[pip - 1].x, y: .68 }; }
  h[2] = { x: .42, y: .72 }; h[3] = { x: .45, y: .7 }; h[4] = { x: .48, y: .68 }; return h; })();
let seed = 1; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const fl = faceFeatures({}, null); fl.face = true;
const ff = handFeatures([hand], undefined, 0.75);
if (!ff.fist) { console.log("fixture is not a fist", ff); process.exit(1); }
const FPS = 30, T = 20 * FPS;
function run(r, L, start = "hand") {
  const c = createChooser(); let missing = false, ok = 0, leaves = 0, prev = false, t0 = null, n = 0;
  const pOut = 1 / L, pIn = r >= 1 ? 0 : pOut * r / (1 - r); // stationary missing fraction r
  for (let i = 0; i < T; i++) {
    if (missing) { if (rnd() < pOut) missing = false; } else if (rnd() < pIn) missing = true;
    const f = { ...fl, ...handFeatures(missing ? [] : [hand], undefined, 0.75) };
    c.step(f, i * 1000 / FPS);
    const on = c.current === "fistbump";
    if (on && t0 === null) t0 = i * 1000 / FPS;
    if (i >= 2 * FPS) { n++; if (on) ok++; if (prev && !on) leaves++; }
    prev = on;
  }
  return { ok: ok / n, leaves, t0 };
}
console.log("r = long-run share of frames with no hand; L = mean burst length (frames @30fps)");
console.log("r     L(frames/ms)  right-meme-share  leaves/18s (mean of 200 runs)  first-shown ms");
for (const r of [.1, .3, .5]) for (const L of [1, 3, 6, 12, 24, 45]) {
  let ok = 0, lv = 0, ft = []; const R = 200;
  for (let k = 0; k < R; k++) { const o = run(r, L); ok += o.ok; lv += o.leaves; if (o.t0 !== null) ft.push(o.t0); }
  ft.sort((a, b) => a - b);
  console.log(`${r.toFixed(1)}  ${String(L).padStart(2)}/${String(Math.round(L * 1000 / FPS)).padStart(4)}      ${(100 * ok / R).toFixed(1).padStart(5)} %          ${(lv / R).toFixed(2).padStart(5)}      median ${Math.round(ft[ft.length >> 1] ?? NaN)} p90 ${Math.round(ft[Math.floor(ft.length * .9)] ?? NaN)} (${ft.length}/${R} ever)`);
}
