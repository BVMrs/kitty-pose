// Minimum eyes-closed hold (peak 1.0, 70 ms close, 100 ms open, neutral face) that ever shows zzz, and how long it stays after.
import { createChooser, faceFeatures, handFeatures } from "../../memes.js";
const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
lm[33] = { x: 0.4, y: 0.4 }; lm[263] = { x: 0.6, y: 0.4 }; lm[234] = { x: 0.3, y: 0.5 }; lm[454] = { x: 0.7, y: 0.5 };
for (const fps of [30, 15]) for (const hold of [100, 150, 175, 200, 225, 250, 300, 400, 600]) {
  let n = 0, onset = [], tail = [];
  for (let i = 0; i < 100; i++) {
    const dt = 1000 / fps, c = createChooser(); let on = null, off = null, sh = false; const t0 = (i / 100) * dt;
    for (let t = -500 + t0, k = 0; t < 2500; t += dt, k++) {
      const b = t < 0 ? 0 : t < 70 ? t / 70 : t < 70 + hold ? 1 : t < 170 + hold ? 1 - (t - 70 - hold) / 100 : 0;
      c.step({ ...handFeatures([], lm), ...faceFeatures({ eyeBlinkLeft: b, eyeBlinkRight: b }, lm) }, k * dt);
      if (c.current === "sleepy" && !sh) { sh = true; on = t; } if (sh && c.current !== "sleepy" && off === null) off = t;
    }
    if (sh) { n++; onset.push(on); tail.push(off - (170 + hold)); }
  }
  const m = (a) => a.length ? Math.round(a.reduce((x, y) => x + y) / a.length) : "-";
  console.log(`${fps}fps hold ${String(hold).padStart(3)} ms: zzz ${n}%  onset after eyes shut ${m(onset)} ms  stays ${m(tail)} ms after eyes fully open`);
}
