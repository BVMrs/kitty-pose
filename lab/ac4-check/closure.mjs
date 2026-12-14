// AC-4 part 1 prototype: what does the shipped app load, and does any of it live under demo/?
// usage: node closure.mjs <repo-root>   -> prints violations, exit 1 if any.
// Roots: index.html, sw.js (+ every file they name). Edges: static/dynamic import specifiers, <script src>, <link href>,
// string literals in sw.js's SHELL, new URL("x", import.meta.url). Any string literal or attribute that resolves under demo/
// is a violation, wherever it sits in the graph. Comments are stripped first, so "see demo/x.mjs" is not a hit.
import { readFileSync, existsSync } from "node:fs";
import { join, resolve, dirname, relative, sep } from "node:path";
const root = resolve(process.argv[2] || ".");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1").replace(/<!--[\s\S]*?-->/g, "");
const bad = [], seen = new Set(), queue = ["index.html", "sw.js"];
const under = (p) => { const r = relative(root, p).split(sep); return r[0] === "demo"; };
while (queue.length) {
  const f = queue.pop(); if (seen.has(f)) continue; seen.add(f);
  const abs = join(root, f); if (!existsSync(abs)) continue;
  const src = strip(readFileSync(abs, "utf8")), here = dirname(abs);
  const specs = new Set();
  for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|importScripts\s*\(\s*)["'`]([^"'`$]+)["'`]/g)) specs.add(m[1]);
  for (const m of src.matchAll(/\b(?:src|href)\s*=\s*["']?([^"'\s>]+)/g)) specs.add(m[1]);
  for (const m of src.matchAll(/new URL\(\s*["'`]([^"'`$]+)["'`]/g)) specs.add(m[1]);
  if (f === "sw.js") for (const m of src.matchAll(/["'`]([^"'`\s$]*[.\/][^"'`\s$]*)["'`]/g)) specs.add(m[1]);
  for (const s of specs) {
    if (/^(https?:|data:|blob:|#)/.test(s)) continue;
    const p = resolve(s.startsWith("/") ? root : here, s.replace(/^\//, "").split(/[?#]/)[0]);
    if (under(p)) bad.push(`${f}: loads ${relative(root, p)}`);
    else if (/\.(m?js|html)$/.test(p) && !p.includes(sep + "vendor" + sep)) queue.push(relative(root, p));
  }
  // anything that still spells demo/ after joining or templating: flag the literal for a human
  for (const m of src.matchAll(/["'`][^"'`\n]*\bdemo\/[^"'`\n]*["'`]/g)) if (!bad.some((b) => b.startsWith(f + ":"))) bad.push(`${f}: literal ${m[0]}`);
  for (const m of src.matchAll(/de["'`]\s*\+\s*["'`]mo/g)) bad.push(`${f}: split literal ${m[0]}`);
}
for (const b of bad) console.log("FAIL " + b);
console.log(`${bad.length ? "FAIL" : "PASS"} closure: ${seen.size} files reached [${[...seen].sort().join(" ")}]`);
process.exit(bad.length ? 1 : 0);
