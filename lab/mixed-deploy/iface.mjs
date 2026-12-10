// For every commit that touched a JS module: would new importer + OLD dependency (or old importer + NEW dependency)
// link? Models a page load where sw.js's 3 s network-first timeout serves one file from cache and the rest fresh.
// usage: node iface.mjs <repo>
import { execFileSync } from "node:child_process";
const repo = process.argv[2] || ".";
const git = (...a) => { try { return execFileSync("git", ["-C", repo, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return null; } };
const MODS = ["app.js", "memes.js", "cats.js", "crop.js"];
const exportsOf = (s) => { const out = new Set();
  for (const m of s.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) out.add(m[1]);
  for (const m of s.matchAll(/export\s*\{([^}]*)\}/g)) m[1].split(",").forEach((x) => { const n = x.trim().split(/\s+as\s+/).pop(); if (n) out.add(n); });
  return out; };
const importsOf = (s) => { const out = []; // [file, name]
  for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*"\.\/([\w.-]+)"/g))
    for (const x of m[1].split(",")) { const n = x.trim().split(/\s+as\s+/)[0]; if (n) out.push([m[2], n]); }
  return out; };
const commits = git("log", "--format=%h", "--all", "--", ...MODS).split("\n").filter(Boolean);
let rows = [], broken = 0, pairs = 0, bumped = 0;
for (const c of commits) {
  const p = git("rev-parse", "-q", "--verify", c + "^")?.trim(); if (!p) continue;
  const at = (rev) => Object.fromEntries(MODS.map((f) => [f, git("show", `${rev}:${f}`)]));
  const N = at(c), O = at(p); for (const f of MODS) { N[f] ??= ""; O[f] ??= ""; }
  const changed = MODS.filter((f) => N[f] !== O[f]);
  const swv = (r) => git("show", `${r}:sw.js`)?.match(/const V = "([^"]+)"/)?.[1];
  const vb = swv(c) !== swv(p);
  const bad = [];
  for (const imp of MODS) for (const [dep, name] of importsOf(N[imp])) {            // importer new, dep old
    if (changed.includes(dep) && !changed.includes(imp) === false && O[dep] && !exportsOf(O[dep]).has(name)) bad.push(`new ${imp} + old ${dep}: ${name} missing`);
  }
  for (const imp of MODS) for (const [dep, name] of importsOf(O[imp])) {            // importer old, dep new
    if (changed.includes(dep) && !exportsOf(N[dep]).has(name)) bad.push(`old ${imp} + new ${dep}: ${name} missing`);
  }
  pairs++; if (bad.length) broken++; if (vb) bumped++;
  rows.push({ c, changed: changed.join(","), vBumped: vb, bad });
}
for (const r of rows) console.log(r.c, r.vBumped ? "V+" : "V=", r.changed.padEnd(28), r.bad.join("; ") || "links either way");
console.log(`\n${pairs} commits with module changes; ${broken} would fail to link on a mixed old/new load; ${bumped} bumped V`);
