// Face lost while the head turns away: faceFeatures({}, undefined) gives yaw 0 and face:false, so lookaway (a pure |yaw| score)
// cannot survive the detector losing the face at large turn angles. Head turns 0 -> peak -> 0 at constant angular speed,
// through the real faceFeatures + createChooser at 30 fps. Face is lost when |true yaw| > T (MediaPipe's real T is UNMEASURED: swept).
// Nose depth p swept as in head-yaw. Usage: node sim.mjs
import { faceFeatures, createChooser } from "../../memes.js";
import { writeFileSync } from "node:fs";
const rad = (d) => (d * Math.PI) / 180;
function lms(yawD, p, w = 7.5) {
  const base = { 1: [0, 1, p], 33: [-4.5, -2, 1], 263: [4.5, -2, 1], 234: [-w, 0, 0], 454: [w, 0, 0] };
  const c = Math.cos(rad(yawD)), s = Math.sin(rad(yawD));
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  for (const [k, [x0, y0, z0]] of Object.entries(base)) lm[k] = { x: 0.5 + (x0 * c + z0 * s) * 0.02, y: 0.5 + y0 * 0.02, z: 0 };
  return lm;
}
const out = []; const log = (s) => { out.push(s); console.log(s); };
const FPS = 30, SPEED = 90; // deg/s
function run(peak, hold, T, p, carry = 0) {
  const ch = createChooser(); const shown = []; let t = 0, lastYaw = 0, lastT = -1e9;
  const seq = []; // yaw angles per frame: ramp up, hold, ramp down, then 1.5 s neutral
  const n = Math.round((peak / SPEED) * FPS);
  for (let i = 0; i <= n; i++) seq.push((peak * i) / n);
  for (let i = 0; i < hold * FPS; i++) seq.push(peak);
  for (let i = n; i >= 0; i--) seq.push((peak * i) / n);
  for (let i = 0; i < 1.5 * FPS; i++) seq.push(0);
  for (const y of seq) {
    const lost = Math.abs(y) > T;
    const f = { ...faceFeatures({}, lost ? undefined : lms(y, p)), anyHand: 0, pointing: 0, fist: 0 };
    t += 1000 / FPS;
    if (!lost) { lastYaw = f.yaw; lastT = t; }
    else if (carry && Math.abs(lastYaw) > 0.5 && t - lastT < carry) f.yaw = lastYaw;   // proposed: keep a large last yaw for `carry` ms
    ch.step(f, t); shown.push(ch.current);
  }
  const holdStart = n + 1, holdEnd = n + 1 + hold * FPS;
  const shownHold = shown.slice(holdStart, holdEnd).filter((m) => m === "lookaway").length / (hold * FPS);
  const shownAny = shown.filter((m) => m === "lookaway").length / FPS;
  return { shownHold, shownAny, sw: shown.filter((m, i) => i && m !== shown[i - 1]).length };
}
log("A. head held at peak yaw for 2 s (turn at 90 deg/s). cell = fraction of the hold in which 'lookaway' is shown; p = nose protrusion cm");
const Ts = [35, 45, 55, 65, 75, 200];
for (const p of [5, 7, 9]) {
  log(`\np=${p}   lost above T=` + Ts.join("   "));
  for (const peak of [30, 40, 50, 60, 70, 80]) log(`peak ${String(peak).padStart(2)}      ` + Ts.map((T) => run(peak, 2, T, p).shownHold.toFixed(2).padStart(5)).join("   "));
}
log("\nB. total seconds 'lookaway' is shown over the whole turn-hold-return (p=7, peak 70, hold 2 s) by T");
for (const T of Ts) { const r = run(70, 2, T, 7); log(`T=${T}: ${r.shownAny.toFixed(2)} s, switches ${r.sw}`); }
log("\nB2. same with the proposed carry of the last |yaw|>0.5 for 1500 ms after the face is lost (p=7, peak 70, hold 2 s)");
for (const T of Ts) { const r = run(70, 2, T, 7, 1500); log(`T=${T}: ${r.shownAny.toFixed(2)} s, switches ${r.sw}; hold fraction ${r.shownHold.toFixed(2)}`); }
log("   carry 1500 ms with a 4 s hold lost at T=55: " + run(70, 4, 55, 7, 1500).shownHold.toFixed(2) + " of hold (carry expires; permanent loss needs a longer or unbounded carry while lost)");
log("\nC. score at yaw features when face lost: lookaway/side-eye/huh all read yaw=0, roll=0 -> " + JSON.stringify(faceFeatures({}, undefined)).slice(0, 120));
writeFileSync(new URL("./output.txt", import.meta.url), out.join("\n") + "\n");
