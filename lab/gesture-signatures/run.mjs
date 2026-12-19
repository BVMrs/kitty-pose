// Which finger-state signatures (thumb,index,middle,ring,pinky) do the 33 HaGRID classes produce through the real fingerState(),
// and which unmapped classes could be a NEW meme with a pure signature (not already claimed by a mapped gesture)?
// usage: node run.mjs [annotations/test dir]   aspect fixed at 4:3 (true size not known for unmapped classes)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const { fingerState, validHand, handFeatures, MEMES } = await import("../../memes.js");
const dir = process.argv[2] || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2/annotations/test");
const A = 4 / 3, sig = (h) => { const s = fingerState(h, A); return [s.thumb, s.index, s.middle, s.ring, s.pinky].map((x) => (x ? 1 : 0)).join(""); };
const byCls = {}, bySig = {};
for (const f of readdirSync(dir).sort()) {
  const cls = f.replace(".json", ""), j = JSON.parse(readFileSync(join(dir, f), "utf8"));
  for (const id in j) {
    const e = j[id], i = e.labels.indexOf(cls);
    if (e.labels.filter((l) => l === cls).length !== 1 || e.hand_landmarks?.length !== e.labels.length) continue;
    const h = (e.hand_landmarks[i] || []).map(([x, y]) => ({ x, y }));
    if (!validHand(h) || e.labels.length > 1 && cls !== "no_gesture") continue;
    const s = sig(h), hf = handFeatures([h], undefined, A);
    const meme = Object.entries(hf).filter(([k, v]) => v === 1 && k !== "anyHand").map(([k]) => k).join("+") || "-";
    ((byCls[cls] ??= { n: 0, sig: {}, memeHit: 0 }).n++, byCls[cls].sig[s] = (byCls[cls].sig[s] || 0) + 1);
    if (meme !== "-") byCls[cls].memeHit++;
    (bySig[s] ??= {})[cls] = (bySig[s][cls] || 0) + 1;
  }
}
const pc = (a, b) => (100 * a / b).toFixed(0).padStart(3) + "%";
console.log("class | n | hand-flag fires | top 3 signatures (thumb index middle ring pinky; 1=extended)");
for (const c of Object.keys(byCls)) { const r = byCls[c];
  const top = Object.entries(r.sig).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s, k]) => `${s} ${pc(k, r.n)}`).join("  ");
  console.log(c.padEnd(16), String(r.n).padStart(5), pc(r.memeHit, r.n), "|", top); }
//SIG4
console.log("\nsignature | total | top classes (share of signature)");
for (const [s, m] of Object.entries(bySig).sort((a, b) => Object.values(b[1]).reduce((x, y) => x + y) - Object.values(a[1]).reduce((x, y) => x + y)).slice(0, 14)) {
  const t = Object.values(m).reduce((x, y) => x + y);
  console.log(s, String(t).padStart(6), Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, k]) => `${c} ${pc(k, t)}`).join("  ")); }
// thumb-agnostic: index middle ring pinky only (the thumb bit is the noisy one); candidate NEW gestures
const four = {}, tot4 = {};
for (const [s, m] of Object.entries(bySig)) { const k = s.slice(1); for (const [c, n] of Object.entries(m)) { (four[k] ??= {})[c] = (four[k][c] || 0) + n; tot4[c] = (tot4[c] || 0) + n; } }
console.log("\nthumb-agnostic pattern (index middle ring pinky) | n | recall of its top class | precision-ish: top classes");
for (const k of ["1100", "0100", "1110", "1001", "0111", "0001", "1101", "1111", "0000"]) {
  const m = four[k] || {}, t = Object.values(m).reduce((x, y) => x + y, 0);
  console.log(k, String(t).padStart(6), Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c, n]) => `${c} ${pc(n, tot4[c])} of class`).join("; ")); }
const ALL = Object.values(tot4).reduce((x, y) => x + y);
const cand = { peace: ["1100", ["peace", "peace_inverted", "two_up", "two_up_inverted"]], rock: ["1001", ["rock"]], three: ["1110", ["three"]], ok: ["0111", ["ok"]], "middle finger": ["0100", ["middle_finger"]] };
console.log("\ncandidate new gesture | pattern | recall on target classes | fires on OTHER classes (n, % of their hands) | on no_gesture");
for (const [name, [k, cl]] of Object.entries(cand)) { const t = cl.reduce((a, c) => a + tot4[c], 0), hit = cl.reduce((a, c) => a + (four[k]?.[c] || 0), 0), all = Object.values(four[k] || {}).reduce((x, y) => x + y, 0), fp = all - hit;
  console.log(name.padEnd(14), k, pc(hit, t), `${fp} (${(100 * fp / (ALL - t)).toFixed(1)}%)`, pc(four[k]?.no_gesture || 0, tot4.no_gesture)); }
