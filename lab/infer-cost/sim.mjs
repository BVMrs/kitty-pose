// Pose-to-meme latency under three per-frame scheduling policies, through the real createChooser().
// Cost model: face = f ms, hand(numHands=2) = R2*f, hand(numHands=1) = R1*f (ratios from the benchmark, output.txt).
// Detection is synchronous and driven by requestVideoFrameCallback, so a tick lasts ceil(cost / frame) camera frames.
// usage: node sim.mjs R2 R1
import { createChooser, faceFeatures, handFeatures } from "../../memes.js";
const [R2, R1] = process.argv.slice(2).map(Number), FRAME = 1000 / 30;
const idle = { ...faceFeatures({}), ...handFeatures([]) };
const poses = { "fist (hand)": { ...idle, anyHand: 1, fist: 1 }, "pop (face)": { ...idle, jawOpen: 1 } };
const wanted = { "fist (hand)": "fistbump", "pop (face)": "pop" };
const policies = {
  "today: both every tick": (i, f) => ({ cost: f * (1 + R2), hand: true }),
  "hand every 2nd tick": (i, f) => ({ cost: f * (1 + (i % 2 ? 0 : R2)), hand: !(i % 2) }),
  "numHands 1 (loses wizard, yippee)": (i, f) => ({ cost: f * (1 + R1), hand: true }),
};
const handKeys = Object.keys(handFeatures([]));
function run(policy, pose, f, onset) {
  const c = createChooser(), held = Object.fromEntries(handKeys.map((k) => [k, idle[k]]));
  let t = 0, busy = 0;
  for (let i = 0; t < onset + 20000; i++) {
    const p = policy(i, f), seen = t >= onset ? poses[pose] : idle;
    if (p.hand) for (const k of handKeys) held[k] = seen[k];
    c.step({ ...seen, ...held }, t);
    if (t >= onset) busy = Math.max(busy, p.cost);
    if (c.current === wanted[pose]) return { latency: t + p.cost - onset, busy, mean: 0 };
    t += Math.max(1, Math.ceil(p.cost / FRAME - 1e-9)) * FRAME;
  }
  return { latency: Infinity, busy };
}
console.log("face ms | policy | mean detect ms per tick | pose | median latency ms | p90");
for (const f of [8, 15, 30, 60, 120]) for (const [name, pol] of Object.entries(policies)) for (const pose in poses) {
  const lat = [];
  for (let k = 0; k < 200; k++) lat.push(run(pol, pose, f, 2000 + k * 1.7).latency);
  lat.sort((a, b) => a - b);
  console.log([f, name, ((pol(0, f).cost + pol(1, f).cost) / 2).toFixed(0), pose, lat[100].toFixed(0), lat[180].toFixed(0)].join(" | "));
}
