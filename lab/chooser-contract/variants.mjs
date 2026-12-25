// Writes textual variants of the real memes.js. usage: node variants.mjs <outdir>
//   fixed.mjs  margin branch also drops the pending switch
//   probe.mjs  master behaviour, plus counts commits whose pending window had a non-qualifying frame
import fs from "node:fs";
const out = process.argv[2];
const src = fs.readFileSync(new URL("../../memes.js", import.meta.url), "utf8");
const sub = (s, a, b) => { if (!s.includes(a)) throw new Error("no match: " + a); return s.replace(a, b); };
const MARGIN = 'if (best !== "stare" && ema[best] < ema[c.current] + 0.08) return false;';
fs.writeFileSync(`${out}/fixed.mjs`, sub(src, MARGIN, 'if (best !== "stare" && ema[best] < ema[c.current] + 0.08) { pending = null; return false; }'));
let p = sub(src, MARGIN, 'if (best !== "stare" && ema[best] < ema[c.current] + 0.08) { c.broken = true; return false; }');
p = sub(p, "pending = best; pendingSince = now; return false;", "pending = best; pendingSince = now; c.broken = false; return false;");
p = sub(p, "c.current = best; pending = null; return true;", "if (c.broken) c.stale = (c.stale || 0) + 1; c.current = best; pending = null; return true;");
fs.writeFileSync(`${out}/probe.mjs`, p);
