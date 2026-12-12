// usage: node summarize.mjs OUT.json  -> per HaGRID class: what meme the real app showed at the end of each image's frames.
import { readFileSync } from "node:fs";
import { handFeatures, MEMES } from "../../memes.js";
const d = JSON.parse(readFileSync(process.argv[2], "utf8"));
const want = { like: ["thumbs"], call: ["shaka"], fist: ["fistbump", "angry-fist"], one: ["point", "laugh-point"], palm: ["stop"], stop: ["stop"] };
const by = new Map();
for (const f of d.frames) { if (!by.has(f.i)) by.set(f.i, []); by.get(f.i).push(f); }
const rows = [];
for (const it of d.items) {
  const fs = by.get(it.i) || [];
  if (fs.length < 3) { rows.push({ ...it, n: fs.length, missing: true }); continue; }
  const tail = fs.slice(Math.ceil(fs.length / 2));                    // the second half: the chooser has settled
  const fin = fs[fs.length - 1].cur;
  const modal = Object.entries(tail.reduce((a, f) => ((a[f.cur] = (a[f.cur] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1])[0][0];
  const handSeen = tail.filter((f) => f.hands.length).length / tail.length;
  const faceSeen = tail.filter((f) => f.face).length / tail.length;
  const ever = new Set(fs.map((f) => f.cur));
  // offline-style: hand-only gesture on the app's own landmarks at the true video aspect
  const g = fs.filter((f) => f.hands.length).map((f) => { const h = handFeatures(f.hands, null, f.vw / f.vh); return Object.entries(h).filter(([k, v]) => v === true).map(([k]) => k).join("+"); });
  rows.push({ ...it, n: fs.length, fin, modal, handSeen, faceSeen, ever: [...ever], gest: g.length ? g[g.length - 1] : "", vw: fs[0].vw, vh: fs[0].vh });
}
const ok = (r) => !r.missing && want[r.cls]?.includes(r.fin);
const cls = [...new Set(d.items.map((i) => i.cls))];
console.log(`images ${d.items.length}, detections ${d.frames.length}, per image median ${(() => { const n = rows.map((r) => r.n).sort((a, b) => a - b); return n[n.length >> 1]; })()} of ${d.meta.K} frames; video ${rows.find((r) => r.vw)?.vw}x${rows.find((r) => r.vw)?.vh}`);
console.log(`errors ${d.errors.length}, hosts ${d.hosts.join(",")}, POSTs ${d.posts.length}`);
console.log("\nclass | n | hand seen | face seen | expected meme shown at end | final meme distribution");
for (const c of cls) {
  const rs = rows.filter((r) => r.cls === c && !r.missing);
  const dist = Object.entries(rs.reduce((a, r) => ((a[r.fin] = (a[r.fin] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ");
  const hs = rs.filter((r) => r.handSeen > 0.5).length;
  const fc = rs.filter((r) => r.faceSeen > 0.5).length;
  console.log(`${c} | ${rs.length} | ${hs}/${rs.length} | ${fc}/${rs.length} | ${want[c] ? rs.filter(ok).length + "/" + rs.length : "-"} | ${dist}`);
}
const missing = rows.filter((r) => r.missing).length;
console.log("\nimages with <3 detections:", missing);
const mapped = rows.filter((r) => want[r.cls] && !r.missing);
const hasHand = mapped.filter((r) => r.handSeen > 0.5);
console.log(`mapped classes: shown ${mapped.filter(ok).length}/${mapped.length}; of images where the model saw a hand: ${hasHand.filter(ok).length}/${hasHand.length}`);
const wrongWhenHand = hasHand.filter((r) => !ok(r)).reduce((a, r) => ((a[`${r.cls}->${r.fin}`] = (a[`${r.cls}->${r.fin}`] || 0) + 1), a), {});
console.log("wrong although the hand was seen:", JSON.stringify(wrongWhenHand));
const other = rows.filter((r) => !want[r.cls] && !r.missing);
console.log(`unmapped classes (should not show a hand meme): ${other.filter((r) => ["thumbs", "shaka", "fistbump", "angry-fist", "point", "laugh-point", "stop", "wizard", "yippee", "think"].includes(r.fin)).length}/${other.length} show a hand meme; face meme ${other.filter((r) => !["stare", "thumbs", "shaka", "fistbump", "angry-fist", "point", "laugh-point", "stop", "wizard", "yippee", "think"].includes(r.fin)).length}`);
const faceMemes = rows.filter((r) => !r.missing && want[r.cls] && r.handSeen > 0.5 && !ok(r) && !["stare"].includes(r.fin));
console.log("mapped images where hand was seen but another meme won:", faceMemes.map((r) => `${r.cls}/${r.file}:${r.fin}`).join(" "));
console.log("\nfirst-half vs second-half flips (images whose meme changed within the last half):", rows.filter((r) => !r.missing && r.modal !== r.fin).length);
