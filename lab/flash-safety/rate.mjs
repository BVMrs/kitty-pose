// Fastest meme-swap rate the real createChooser() can be driven to, by adversarial feature streams.
// Strategy: at each frame, feed the features that maximise the currently-pending-other meme (oracle alternate between two memes),
// at several frame rates; also random search. Report min gap between committed changes and max changes in any 1 s window.
import { createChooser, MEMES } from "../../memes.js";
const base = { face: true, jawOpen: 0, eyeWide: 0, blink: 0, squint: 0, smile: 0, frown: 0, browInnerUp: 0, browOuterUp: 0, browUp: 0, browDown: 0, gazeSide: 0, roll: 0, yaw: 0,
  thumbsUp: 0, pointing: 0, openPalm: 0, twoPalms: 0, fist: 0, shaka: 0, handAtChin: 0, handsUp: 0, anyHand: 0 };
const A = { ...base, shaka: 1, anyHand: 1 }, B = { ...base, thumbsUp: 1, anyHand: 1 }, C = { ...base, blink: 1 };
function run(fps, gen, secs = 120) {
  const c = createChooser(), ch = [], dt = 1000 / fps; let t = 1000;
  for (let i = 0; i < secs * fps; i++, t += dt) if (c.step(gen(i, t, c), t)) ch.push(t);
  let max1s = 0; for (let i = 0, j = 0; i < ch.length; i++) { while (ch[i] - ch[j] >= 1000) j++; max1s = Math.max(max1s, i - j + 1); }
  const gaps = ch.slice(1).map((x, i) => x - ch[i]);
  return { n: ch.length, minGap: gaps.length ? Math.min(...gaps) : null, max1s };
}
const rows = [];
for (const fps of [5, 10, 15, 30, 60, 120]) {
  // alternate every k frames between two feature sets, k from 1..fps/2 -> find worst
  let worst = { max1s: 0 };
  for (const [x, y] of [[A, B], [A, C], [B, C], [A, base]]) for (let k = 1; k <= Math.max(2, fps); k++) {
    const r = run(fps, (i) => (Math.floor(i / k) % 2 ? x : y), 60);
    if (r.max1s > worst.max1s) worst = { ...r, k, period_ms: Math.round(k * 1000 / fps) };
  }
  // random: each frame pick a random single-meme feature vector
  let seed = 1; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const pool = [A, B, C, base, { ...base, fist: 1, anyHand: 1 }, { ...base, pointing: 1, anyHand: 1 }, { ...base, jawOpen: 1 }, { ...base, smile: 1 }];
  const rr = run(fps, () => pool[Math.floor(rnd() * pool.length)], 300);
  rows.push({ fps, worstAlternating: worst, random300s: rr });
}
for (const r of rows) console.log(JSON.stringify(r));
