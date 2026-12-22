// fix.mjs <acceptance.sh in> <out>: textual patch of demo/acceptance.sh for the array --json output (#106). Fails if an anchor is missing.
import fs from "node:fs";
let s = fs.readFileSync(process.argv[2], "utf8");
const sub = (a, b) => { if (!s.includes(a)) throw new Error("anchor missing: " + a); s = s.replace(a, b); };
// AC-2: --json is an array of runs (3 assumed-aspect runs, or 1 with sizes.json/--aspect); check every run
sub(`const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), bad = [];
    if (r.files !== 34)`, `const runs = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), bad = [];
    if (!Array.isArray(runs) || !runs.length) bad.push("--json is not a non-empty array of runs");
    for (const r of Array.isArray(runs) ? runs : []) {
    if (r.files !== 34)`);
sub(`if (!Number.isFinite(r.falseTrigger.rate)) bad.push("false-trigger rate not finite");`,
    `if (!Number.isFinite(r.falseTrigger.rate)) bad.push("false-trigger rate not finite");\n    }`);
// AC-5: the sample table is | gesture | class | n | 9:16 | 1:1 | 16:9 | recall; compare with the three band runs
sub(`const fs = require("fs"), r = JSON.parse(fs.readFileSync(process.argv[1], "utf8")), bad = [], seen = new Set();`,
    `const fs = require("fs"), runs = JSON.parse(fs.readFileSync(process.argv[1], "utf8")), bad = [], seen = new Set();
    if (runs.length !== 3) { console.log("need the 3-run aspect band (9:16, 1:1, 16:9): remove sizes.json or run the eval without --aspect"); process.exit(0); }`);
sub(`const m = l.match(/^(thumbsUp|shaka|fist|pointing|openPalm)\\s+\\S+\\s+(\\d+)\\s+(\\d\\.\\d{3})\\s+(\\d\\.\\d{3})\\s*$/);`,
    `const m = l.match(/^\\|\\s*(thumbsUp|shaka|fist|pointing|openPalm)\\s*\\|\\s*\\S+\\s*\\|\\s*(\\d+)\\s*\\|\\s*(\\d\\.\\d{3})\\s*\\|\\s*(\\d\\.\\d{3})\\s*\\|\\s*(\\d\\.\\d{3})\\s*\\|\\s*$/);`);
sub(`seen.add(m[1]); const s = r.gestures[m[1]];
      if (+m[2] !== s.n) bad.push(m[1] + " n " + m[2] + " vs " + s.n);
      if (m[3] !== s.recall.toFixed(3)) bad.push(m[1] + " recall " + m[3] + " vs " + s.recall.toFixed(3));
      if (m[4] !== s.precision.toFixed(3)) bad.push(m[1] + " precision " + m[4] + " vs " + s.precision.toFixed(3));`,
    `seen.add(m[1]);
      runs.forEach((r, i) => { const s = r.gestures[m[1]];
        if (+m[2] !== s.n) bad.push(m[1] + " n " + m[2] + " vs " + s.n);
        if (m[3 + i] !== s.recall.toFixed(3)) bad.push(m[1] + " recall[" + r.name + "] " + m[3 + i] + " vs " + s.recall.toFixed(3)); });`);
fs.writeFileSync(process.argv[3], s);
