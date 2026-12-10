// Usage: node big.mjs <src-class.json> <out-dir> <copies>  — writes <out-dir>/<same name> with the entries repeated under new keys,
// to find where demo/eval-hagrid.js (one readFileSync + JSON.parse per class file) stops scaling.
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
const [src, out, n] = process.argv.slice(2);
const j = JSON.parse(readFileSync(src, "utf8"));
const keys = Object.keys(j);
const parts = [];
for (let c = 0; c < +n; c++) for (const k of keys) parts.push(JSON.stringify(`${c}_${k}`) + ":" + JSON.stringify(j[k]));
mkdirSync(out, { recursive: true });
const f = join(out, basename(src));
writeFileSync(f, "{" + parts.join(",") + "}");
console.log(f, Math.round(statSync(f).size / 1e6) + " MB", keys.length * +n + " images");
