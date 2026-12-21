// patch.mjs <src> <dst> <shakaT2|""> <tp|""> <up|""> : textual patch of the REAL memes.js (fails loudly if an anchor is missing)
import fs from "node:fs";
const [src, dst, t2, tp, up] = process.argv.slice(2);
let s = fs.readFileSync(src, "utf8");
const sub = (a, b) => { if (!s.includes(a)) throw new Error("anchor missing: " + a); s = s.replace(a, b); };
if (t2) {
  const thumbTest = `(d(h[4], h[9]) > d(h[3], h[9]) * 1.1 && d(h[4], h[5]) > d(h[0], h[5]) * ${t2}${tp ? ` && d(h[4], h[17]) > ${tp} * s.size` : ""})`;
  sub("else if (s.thumb && s.pinky && !s.index", `else if (${thumbTest} && s.pinky && !s.index`);
}
if (up) sub("s.size * 0.35", `s.size * ${up}`);
fs.writeFileSync(dst, s);
