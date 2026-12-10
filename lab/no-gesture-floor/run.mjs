// What fires on HaGRID no_gesture hands, and what does it cost to bring that to the M3 target (25 %)?
// usage: node run.mjs <annotations/test dir>   (aspect 0.75 = 3:4 portrait, 72 % of HaGRID; 1 = today's eval)
import fs from "node:fs";
import { handFeatures } from "../../memes.js";
import { GESTURES, MAPPED } from "../../demo/eval-hagrid.js";
const dir = process.argv[2];
const load = (cls) => { const j = JSON.parse(fs.readFileSync(`${dir}/${cls}.json`, "utf8")), out = [];
  for (const id in j) (j[id].labels || []).forEach((l, i) => { const h = j[id].hand_landmarks?.[i];
    if (l === cls && Array.isArray(h) && h.length === 21) out.push(h.map(([x, y]) => ({ x, y }))); });
  return out; };
const ng = load("no_gesture");
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
for (const asp of [1, 0.75]) {
  const fired = {}; let any = 0;
  for (const h of ng) { const f = handFeatures([h], null, asp); const p = GESTURES.find((g) => f[g]);
    if (p) { any++; fired[p] = (fired[p] || 0) + 1; } }
  console.log(`aspect ${asp}: no_gesture n=${ng.length} fires ${(any / ng.length * 100).toFixed(1)}%  by gesture:`,
    Object.fromEntries(Object.entries(fired).map(([k, v]) => [k, +(v / ng.length * 100).toFixed(1)])));
}
// Recall of each mapped gesture, and no_gesture fire rate, if we additionally require the hand to be "intentional".
// Candidate cheap gates (all landmark-only): hand size (wrist->middle MCP, in frame units) >= s.
const mapped = {}; for (const c of Object.keys(MAPPED)) mapped[c] = load(c);
const size = (h) => dist(h[0], h[9]);
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
console.log("\nhand size (wrist->mid MCP), quantiles 10/50/90:");
console.log("  no_gesture", [.1, .5, .9].map((p) => q(ng.map(size), p).toFixed(3)).join(" / "));
for (const c of ["like", "call", "fist", "one", "palm", "stop"]) console.log("  " + c.padEnd(10), [.1, .5, .9].map((p) => q(mapped[c].map(size), p).toFixed(3)).join(" / "));
const asp = 0.75;
console.log("\nsize gate s: no_gesture fire %, recall by class (aspect .75)");
for (const s of [0, 0.05, 0.08, 0.1, 0.12, 0.15, 0.2]) {
  const fire = (h) => size(h) >= s && GESTURES.some((g) => handFeatures([h], null, asp)[g]);
  const row = ["like", "call", "fist", "one", "palm", "stop"].map((c) => `${c} ${(mapped[c].filter((h) => size(h) >= s && handFeatures([h], null, asp)[{ like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" }[c]]).length / mapped[c].length).toFixed(2)}`);
  console.log(`s=${s}: ng ${(ng.filter(fire).length / ng.length * 100).toFixed(1)}%  ${row.join("  ")}`);
}
// Upper bound for ANY landmark gate: no_gesture hands that are indistinguishable by gesture flags from a real one.
// Compare fire rate on no_gesture vs mean fire on mapped class of the same flag (is no_gesture just a mix of the five poses?)
console.log("\nfinger-pattern histogram (thumb,index,middle,ring,pinky extended) share of no_gesture hands, top 8, via pointing/openPalm/etc flags is not enough; use tip-to-wrist ratio:");
const ext = (h, t, p) => dist(h[t], h[0]) > dist(h[p], h[0]) * 1.0;
const pat = {}; for (const h of ng) { const k = [[4, 2], [8, 6], [12, 10], [16, 14], [20, 18]].map(([t, p]) => ext(h, t, p) ? 1 : 0).join(""); pat[k] = (pat[k] || 0) + 1; }
console.log(Object.entries(pat).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${(v / ng.length * 100).toFixed(1)}%`).join("  "));
