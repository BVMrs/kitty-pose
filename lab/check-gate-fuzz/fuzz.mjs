// Adversarial tests of `eval-hagrid.js --check` (PR #103 branch). usage: node fuzz.mjs <path to PR checkout>
// Each case runs main() in-process against a dir + thresholds object and records the exit code.
import { mkdtempSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const root = resolve(process.argv[2]);
const { main } = await import(pathToFileURL(join(root, "demo/eval-hagrid.js")));
const FIX = join(root, "test/fixtures/hagrid");
const tmp = mkdtempSync(join(tmpdir(), "gf-"));
function run(t, dir = FIX, raw = null) {
  const f = join(tmp, "t.json"); writeFileSync(f, raw ?? JSON.stringify(t));
  const e = console.error, l = console.log; let msg = "";
  console.error = (m) => { msg += m + "\n"; }; console.log = () => {};
  try { return { code: main(["--check", "--thresholds", f, "--dir", dir]), msg: msg.trim().split("\n")[0] }; }
  catch (x) { return { code: "THROW", msg: String(x.message).slice(0, 80) }; }
  finally { console.error = e; console.log = l; }
}
function subdir(files, mutate) {            // copy some fixture class files into a new dir
  const d = mkdtempSync(join(tmp, "d-"));
  for (const f of files) { if (mutate) writeFileSync(join(d, f), mutate(f)); else copyFileSync(join(FIX, f), join(d, f)); }
  return d;
}
const ALL = readdirSync(FIX);
const FULL = { decided: true, classes: { like: { min_recall: 1 }, call: { min_recall: 1 }, fist: { min_recall: 1 }, one: { min_recall: 1 }, palm: { min_recall: 1 }, stop: { min_recall: 1 } }, distinct: { max_rate: 1 }, no_gesture: { max_rate: 1 } };
const cases = [];
const add = (name, expect, r) => cases.push({ name, expect, ...r });
// 1. vacuous thresholds
add("decided only, no bounds", "should not pass", run({ decided: true }));
add("classes: {} and nothing else", "should not pass", run({ decided: true, classes: {} }));
add("classes is array", "reject", run({ decided: true, classes: [] }));
add("min_recall: null", "fail/reject", run({ ...FULL, classes: { like: { min_recall: null } } }));
add("min_recall: '1.01' (string)", "fail", run({ ...FULL, classes: { like: { min_recall: "1.01" } } }));
add("min_recall: [] (coerces to 0)", "reject", run({ ...FULL, classes: { like: { min_recall: [] } } }));
add("min_recall: -1", "reject", run({ ...FULL, classes: { like: { min_recall: -1 } } }));
add("max_rate: 'x'", "reject", run({ ...FULL, distinct: { max_rate: "x" } }));
add("max_rate: null", "reject (null->0)", run({ ...FULL, distinct: { max_rate: null } }));
add("max_rate: 2", "reject (>1 vacuous)", run({ ...FULL, no_gesture: { max_rate: 2 } }));
add("class bound is a number not object (like: 1)", "reject", run({ ...FULL, classes: { like: 1 } }));
add("class bound null", "reject, not crash", run({ ...FULL, classes: { like: null } }));
add("class bound typo key min_recal", "fail", run({ ...FULL, classes: { like: { min_recal: 0.1 } } }));
add("distinct: {} (no max_rate)", "reject", run({ ...FULL, distinct: {} }));
add("distinct: true", "reject", run({ ...FULL, distinct: true }));
add("typo section 'no_gestures'", "reject unknown key", run({ decided: true, classes: FULL.classes, distinct: FULL.distinct, no_gestures: { max_rate: 0 } }));
add("only 1 of 6 classes bounded (stop dropped)", "should require all 6", run({ ...FULL, classes: { like: { min_recall: 0 } } }));
add("decided:'true' string", "3", run({ ...FULL, decided: "true" }));
add("decided:1", "3", run({ ...FULL, decided: 1 }));
add("json top-level array", "reject", run([]));
add("json null", "reject, not crash", run(null));
add("invalid json", "1", run(null, FIX, "{nope"));
add("empty file", "1", run(null, FIX, ""));
// 2. data-side: partial / wrong dirs
add("dir with only like.json (5 mapped + no_gesture missing), loose bounds on like only", "should fail: missing classes", run({ decided: true, classes: { like: { min_recall: 0 } } }, subdir(["like.json"])));
add("full bounds, but distinct classes absent (only mapped files + no_gesture)", "should fail: distinct n=0", run(FULL, subdir(ALL.filter((f) => !["ok.json", "peace.json"].includes(f)))));
add("only ok.json peace.json + mapped; no_gesture.json missing, no_gesture bound present", "fail", run(FULL, subdir(ALL.filter((f) => f !== "no_gesture.json"))));
add("empty dir", "fail", run(FULL, subdir([])));
add("dir with 1 of 3 fixture hands per class (n=1)", "pass with tiny n?", run(FULL, subdir(ALL, (f) => { const j = JSON.parse(require_read(join(FIX, f))); const k = Object.keys(j)[0]; return JSON.stringify({ [k]: j[k] }); })));
add("all hands have 20 landmarks (all skipped)", "fail", run(FULL, subdir(ALL, (f) => { const j = JSON.parse(require_read(join(FIX, f))); for (const k in j) j[k].hand_landmarks = j[k].hand_landmarks.map((h) => h.slice(0, 20)); return JSON.stringify(j); })));
add("half the hands skipped (still passes?)", "should surface skip rate", run(FULL, subdir(ALL, (f) => { const j = JSON.parse(require_read(join(FIX, f))); const ks = Object.keys(j); ks.slice(1).forEach((k) => { j[k].hand_landmarks = [j[k].hand_landmarks[0].slice(0, 5)]; }); return JSON.stringify(j); })));
add("like.json contents replaced by fist hands (label lies)", "fail", run(FULL, subdir(ALL, (f) => f === "like.json" ? require_read(join(FIX, "fist.json")) : require_read(join(FIX, f)))));
add("hand with NaN/null landmark in like.json", "fail not throw", run(FULL, subdir(ALL, (f) => { const j = JSON.parse(require_read(join(FIX, f))); if (f === "like.json") for (const k in j) j[k].hand_landmarks[0][3] = [null, null]; return JSON.stringify(j); })));
add("JSON file is an array / null", "reject not throw", run(FULL, subdir(ALL, (f) => f === "like.json" ? "null" : require_read(join(FIX, f)))));
add("extra class file 'bogus.json' with 1000 fists", "ignored", run(FULL, subdir([...ALL, "bogus.json"], (f) => f === "bogus.json" ? "{}" : require_read(join(FIX, f)))));
import { readFileSync } from "node:fs";
function require_read(p) { return readFileSync(p, "utf8"); }
// 3. CLI parsing
function cli(argv) { const e = console.error, l = console.log; let msg = ""; console.error = (m) => { msg += m; }; console.log = () => {}; try { return { code: main(argv), msg: msg.slice(0, 80) }; } catch (x) { return { code: "THROW", msg: String(x.message).slice(0, 80) }; } finally { console.error = e; console.log = l; } }
const tf = join(tmp, "t.json"); writeFileSync(tf, JSON.stringify(FULL));
add("--thresholds with no value", "1/2", cli(["--check", "--thresholds"]));
add("--thresholds given without --check (silently ignored)", "should warn", cli(["--thresholds", tf, "--dir", FIX]));
add("--check --dir (no value) -> default dir", "1", cli(["--check", "--thresholds", tf, "--dir"]));
add("--split val --dir FIX with test thresholds file (split field ignored)", "should flag split mismatch", cli(["--check", "--thresholds", tf, "--split", "val", "--dir", FIX]));
for (const c of cases) console.log(`${String(c.code).padEnd(6)} | expect ${c.expect.padEnd(26)} | ${c.name}${c.msg ? "  -> " + c.msg.slice(0, 70) : ""}`);
rmSync(tmp, { recursive: true, force: true });
