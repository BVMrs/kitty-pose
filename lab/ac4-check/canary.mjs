// AC-4 part 2 prototype: does demo/eval-hagrid.js score the handFeatures exported by ../memes.js, whatever its import syntax?
// Copies <repo-root>/{memes.js,demo} to a temp tree, appends a sentinel override that makes handFeatures return thumbsUp
// for every hand, runs the eval on a one-fist fixture and requires the fist to be predicted thumbsUp.
// An eval with its own copy of the rules would still say fist. usage: node canary.mjs <repo-root>
import { cpSync, mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
const root = resolve(process.argv[2] || "."), T = mkdtempSync(join(tmpdir(), "ac4-"));
cpSync(join(root, "demo"), join(T, "demo"), { recursive: true });
for (const f of ["memes.js", "cats.js", "crop.js"]) cpSync(join(root, f), join(T, f));
let m = readFileSync(join(T, "memes.js"), "utf8");
if (!/export function handFeatures\(/.test(m)) { console.log("FAIL canary: memes.js has no 'export function handFeatures('"); process.exit(1); }
m = m.replace("export function handFeatures(", "function realHandFeatures(") +
  "\nexport function handFeatures(hands, face, aspect) { return { ...realHandFeatures(hands, face, aspect), thumbsUp: 1 }; }\n";
writeFileSync(join(T, "memes.js"), m);
// fixture: a clenched fist (all tips at the knuckle), under the HaGRID annotation format
const P = (x, y) => [x, y], hand = Array.from({ length: 21 }, (_, i) => P(0.5 + 0.01 * (i % 5), 0.6 - 0.005 * i));
const dir = join(T, "ann"); mkdirSync(dir);
writeFileSync(join(dir, "fist.json"), JSON.stringify({ a: { labels: ["fist"], hand_landmarks: [hand], user_id: "u" } }));
const r = spawnSync("node", [join(T, "demo/eval-hagrid.js"), "--dir", dir, "--json"], { encoding: "utf8" });
let out; try { out = JSON.parse(r.stdout); } catch { console.log("FAIL canary: eval printed no JSON: " + (r.stderr || "").slice(0, 200)); process.exit(1); }
const row = out.perClass?.fist?.counts || {};
rmSync(T, { recursive: true, force: true });
const ok = (row.thumbsUp || 0) === 1;
console.log(`${ok ? "PASS" : "FAIL"} canary: fist fixture predicted ${JSON.stringify(row)} (want thumbsUp: 1 = eval follows memes.js)`);
process.exit(ok ? 0 : 1);
