// Real createChooser, fake clock. Question: a stall shorter than GAP_MS (2000 ms) keeps ema+pending; does a ghost meme flash?
const { createChooser } = await import(process.env.PATCHED ? "./memes-patched.mjs" : "../../memes.js");
const base = { face: 1, anyHand: 0, fist: 0, pointing: 0, jawOpen: 0, smile: 0, thumbsUp: 0 };
const fistF = { ...base, fist: 1, anyHand: 1 };
let seed = 1; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const FRAME = 33;
// scenario: fist held for `held` ms (pending but maybe not yet committed), then stall `stall` ms, then hand gone (neutral frames) 1.5 s.
function run(held, stall, handGone) {
  const c = createChooser(); let t = 1000; const shown = [];
  const step = (f, dt) => { t += dt; if (c.step(f, t)) shown.push([t, c.current]); };
  for (let i = 0; i < Math.round(held / FRAME); i++) step(fistF, FRAME);
  step(handGone ? base : fistF, stall);          // first frame after the stall
  for (let i = 0; i < 45; i++) step(base, FRAME);
  return { shown, c };
}
console.log("held ms | stall ms | hand gone after stall | switches (time rel. to stall end -> meme)");
for (const held of [66, 100, 150]) for (const stall of [100, 250, 500, 1000, 1900, 2100]) {
  const r = run(held, stall, true);
  console.log(String(held).padStart(4), String(stall).padStart(5), "  ", r.shown.length ? r.shown.map(([t, m]) => `${m}@${t}`).join(" ") : "none");
}
// how often does a ghost show: fist 80..200 ms, random stall U(0,1900), neutral afterwards; count runs where fistbump shown
let ghost = 0, N = 20000, ghostShort = 0;
for (let i = 0; i < N; i++) {
  const held = 60 + rnd() * 140, stall = rnd() * 1900;
  const r = run(held, stall, true);
  if (r.shown.some(([, m]) => m === "fistbump")) { ghost++; }
}
console.log("\nrandom: fist held 60-200 ms (a brush past the camera), stall U(0,1.9s), then gone:", (100 * ghost / N).toFixed(1), "% of runs flash fistbump");
// same with no stall (stall = one frame)
let g0 = 0;
for (let i = 0; i < N; i++) { const r = run(60 + rnd() * 140, FRAME, true); if (r.shown.some(([, m]) => m === "fistbump")) g0++; }
console.log("same, no stall:", (100 * g0 / N).toFixed(1), "%");
// per-stall-length curve
for (const stall of [50, 100, 200, 300, 500, 1000, 1500, 1900]) {
  let g = 0; for (let i = 0; i < 4000; i++) { const r = run(66 + rnd() * 100, stall, true); if (r.shown.some(([, m]) => m === "fistbump")) g++; }
  console.log("stall", stall, "ms ->", (100 * g / 4000).toFixed(1), "% ghost");
}
// shown duration of ghost
const r = run(100, 1000, true); console.log("\nexample 100ms fist + 1s stall:", JSON.stringify(r.shown));
