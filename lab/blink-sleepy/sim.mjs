// Does a natural blink (or a held-eyes-shut laugh) flip the shown meme to "zzz" (sleepy)?
// Synthetic blink: eyeBlink rises 0->peak in `close` ms, holds `hold` ms, falls in `open` ms. Real chooser, 30/15 fps, random phase.
// Usage: node lab/blink-sleepy/sim.mjs
import { createChooser, faceFeatures, handFeatures } from "../../memes.js";
const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
lm[33] = { x: 0.4, y: 0.4 }; lm[263] = { x: 0.6, y: 0.4 }; lm[234] = { x: 0.3, y: 0.5 }; lm[454] = { x: 0.7, y: 0.5 }; lm[1] = { x: 0.5, y: 0.5 };
const prof = (t, p) => t < 0 ? 0 : t < p.close ? p.peak * t / p.close : t < p.close + p.hold ? p.peak : t < p.close + p.hold + p.open ? p.peak * (1 - (t - p.close - p.hold) / p.open) : 0;
function run(p, fps, base, seed) {
  let s = seed; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const c = createChooser(), dt = 1000 / fps, t0 = rnd() * dt; let shown = 0, peakEma = 0, firstT = null;
  for (let t = -600 + t0, k = 0; t < 1500; t += dt, k++) {
    const b = prof(t, p);
    const f = faceFeatures({ eyeBlinkLeft: b, eyeBlinkRight: b, ...base(t) }, lm);
    c.step({ ...handFeatures([], lm), ...f }, k * dt);
    if (c.current === "sleepy") { shown++; if (firstT === null) firstT = t; }
    peakEma = Math.max(peakEma, c.ema.sleepy);
  }
  return { shown: shown * dt, peakEma };
}
const bases = { neutral: () => ({}), laugh: () => ({ mouthSmileLeft: 0.9, mouthSmileRight: 0.9, jawOpen: 0.5, eyeSquintLeft: 0.6, eyeSquintRight: 0.6 }), smile: () => ({ mouthSmileLeft: 0.9, mouthSmileRight: 0.9 }) };
console.log("blink = close/hold/open ms, peak 1.0; fraction of 200 random phases that ever shows zzz");
for (const [bn, base] of Object.entries(bases))
  for (const fps of [30, 15]) for (const [name, p] of Object.entries({
    "normal 70/40/100": { close: 70, hold: 40, open: 100, peak: 1 },
    "slow 100/100/150": { close: 100, hold: 100, open: 150, peak: 1 },
    "long 120/250/150": { close: 120, hold: 250, open: 150, peak: 1 },
    "hold 150/450/150": { close: 150, hold: 450, open: 150, peak: 1 },
    "laugh-squeeze peak .7 hold 400": { close: 100, hold: 400, open: 100, peak: 0.7 },
    "heavy lid peak .6 hold 800": { close: 150, hold: 800, open: 150, peak: 0.6 },
  })) {
    let n = 0, ms = 0, pe = 0; for (let i = 0; i < 200; i++) { const r = run(p, fps, base, i + 1); if (r.shown) n++; ms += r.shown; pe = Math.max(pe, r.peakEma); }
    console.log(`${bn.padEnd(8)} ${String(fps).padStart(2)}fps ${name.padEnd(32)} zzz ${(n / 2).toFixed(0).padStart(3)}%  mean shown ${(ms / 200).toFixed(0).padStart(4)} ms  max sleepy ema ${pe.toFixed(2)}`);
  }
