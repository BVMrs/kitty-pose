// Static audit of the drawn-cat fallback: which memes use it, is each SVG well-formed, and does tilt push the
// text extras (?, zzz) or the face out of the 200x200 viewBox (snap() paints the SVG as an <img>, so overflow is clipped).
import { MEMES } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
const noPhoto = MEMES.filter((m) => !m.img).map((m) => m.id);
console.log("no photo (drawn cat only):", noPhoto.join(", "), `(${noPhoto.length}/${MEMES.length})`);
// well-formedness: tag balance
let bad = 0, n = 0;
for (const m of MEMES) for (const pal of Object.keys(PALETTES)) {
  n++; const s = catSVG(m.cat || {}, pal); const st = [];
  for (const t of s.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    if (t[4]) continue; if (!t[1]) st.push(t[2]); else if (st.pop() !== t[2]) { bad++; break; }
  }
  if (st.length) bad++;
  if (/undefined|NaN/.test(s)) bad++;
}
console.log(`${n} renders (memes x palettes), malformed/undefined: ${bad}`);
// unknown part keys
const parts = { eyes: ["normal","wide","closed","happy","smug","teary","side","stare"], mouth: ["w","scream","smirk","frown","flat","open"],
  paws: ["none","chin","thumbs","point","stop","up","cheeks"], extras: ["none","question","zzz","sparkle","sweat","blush","shock"] };
for (const m of MEMES) for (const k in parts) { const v = m.cat?.[k]; if (v && !parts[k].includes(v)) console.log("unknown part", m.id, k, v); }
// rotation clipping of text extras (approx glyph boxes, Anton is narrow: width ~0.5 em)
const rot = (x, y, deg) => { const a = deg * Math.PI / 180, dx = x - 100, dy = y - 115;
  return [100 + dx * Math.cos(a) - dy * Math.sin(a), 115 + dx * Math.sin(a) + dy * Math.cos(a)]; };
const boxes = { question: [[166, 58 - 46 * 0.75, 166 + 46 * 0.5, 58]], zzz: [[148, 54 - 22 * 0.75, 148 + 11, 54], [162, 38 - 30 * 0.75, 162 + 15, 38]],
  shock: [[22, 60, 40, 84], [160, 60, 178, 84]] };
const head = [[26, 22, 174, 174]]; // ears top y=22, whiskers x 26..174
for (const m of MEMES) { const c = m.cat; if (!c) continue; const t = c.tilt || 0; const out = [];
  for (const b of [...(boxes[c.extras] || []), ...head]) {
    for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) { const [rx, ry] = rot(x, y, t);
      if (rx < 0 || rx > 200 || ry < 0 || ry > 200) out.push(`(${rx.toFixed(0)},${ry.toFixed(0)})`); } }
  if (out.length) console.log("clipped corner", m.id, "tilt", t, c.extras || "", out.join(" ")); }
// text extras need a web font that an SVG-as-<img> cannot load
console.log("text extras use font-family Anton, Impact, sans-serif:", ["question","zzz"].map((k) => MEMES.filter((m) => m.cat?.extras === k).map((m) => m.id).join("/")).join(" ; "));
