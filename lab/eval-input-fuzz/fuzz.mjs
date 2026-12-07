// Adversarial inputs to demo/eval-hagrid.js (master). usage: node fuzz.mjs <repo root>
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const root = resolve(process.argv[2] || ".");
const E = await import(pathToFileURL(join(root, "demo/eval-hagrid.js")));
const fist = (dx = 0) => { // a plausible closed-fist-ish hand: 21 points
  const p = []; for (let i = 0; i < 21; i++) p.push([0.5 + dx + (i % 5) * 0.01, 0.5 + Math.floor(i / 5) * 0.01]); return p; };
const good = () => fist();
const results = [];
const note = (name, verdict, detail = "") => { results.push({ name, verdict, detail }); console.log(`${verdict.padEnd(24)} ${name}${detail ? "  -> " + detail : ""}`); };
function countCase(name, json, cls = "fist") {
  try { const r = E.countFile(cls, json, {}, { noLandmarks: 0 });
    note(name, "ok", `counted=${Object.values(r.conf[cls] || {}).reduce((a, b) => a + b, 0)} skipped=${r.skip.noLandmarks}`);
  } catch (e) { note(name, "THROWS", e.constructor.name + ": " + e.message.slice(0, 60)); }
}
const L = (labels, lm) => ({ x: { labels, hand_landmarks: lm } });
countCase("baseline one good hand", L(["fist"], [good()]));
countCase("entry is null", { x: null });
countCase("entry is a string", { x: "abc" });
countCase("labels missing", { x: { hand_landmarks: [good()] } });
countCase("labels is a string", L("fist", [good()]));
countCase("landmarks is object", L(["fist"], { 0: good() }));
countCase("landmarks shorter than labels", L(["fist", "fist"], [good()]));
countCase("landmarks longer than labels", L(["fist"], [good(), good()]));
countCase("a point is null", L(["fist"], [[...good().slice(0, 20), null]]));
countCase("a point is an object {x,y}", L(["fist"], [[...good().slice(0, 20), { x: .5, y: .5 }]]));
countCase("a point is a 1-array", L(["fist"], [[...good().slice(0, 20), [0.5]]]));
countCase("a point holds strings", L(["fist"], [good().map(([x, y]) => [String(x), String(y)])]));
countCase("a point holds null", L(["fist"], [[...good().slice(0, 20), [null, null]]]));
countCase("NaN coordinate (JSON cannot; via -1e999)", JSON.parse('{"x":{"labels":["fist"],"hand_landmarks":[[' + good().map(([x, y]) => `[${x},${y}]`).slice(0, 20).join(",") + ',[-1e999,0]]]}}'));
countCase("hand_landmarks entry is []", L(["fist"], [[]]));
countCase("hand with 22 points", L(["fist"], [[...good(), [0, 0]]]));
countCase("labels name another class", L(["like"], [good()]));
countCase("3-D points (x,y,z)", L(["fist"], [good().map(([x, y]) => [x, y, 0.1])]));
countCase("top level is an array", [L(["fist"], [good()]).x]);
countCase("top level is null", null);
// directory level
const mk = (files) => { const d = mkdtempSync(join(tmpdir(), "evfuzz-")); for (const [n, c] of Object.entries(files)) writeFileSync(join(d, n), typeof c === "string" ? c : JSON.stringify(c)); return d; };
const dirCase = (name, files, fn) => { const d = mk(files); try { const r = E.evaluateDir(d); note(name, "ok", fn ? fn(r) : ""); } catch (e) { note(name, "THROWS", e.constructor.name + ": " + e.message.slice(0, 70)); } };
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
dirCase("empty dir", {}, (r) => `files=${r.files} missing=${r.missing.length} recall.fist=${r.gestures.fist.recall}`);
dirCase("only fist.json", { "fist.json": L(["fist"], [good()]).x ? { a: { labels: ["fist"], hand_landmarks: [good()] } } : {} }, (r) => `missing=${r.missing.length} recall.fist=${r.gestures.fist.recall} thumbsUp.recall=${r.gestures.thumbsUp.recall}`);
dirCase("unknown class file (typo like.json -> likes.json)", { "likes.json": { a: { labels: ["likes"], hand_landmarks: [good()] } } });
dirCase("unknown class file but zero matching labels", { "bogus.json": { a: { labels: ["fist"], hand_landmarks: [good()] } } }, (r) => `files=${r.files} conf=${JSON.stringify(r.conf)}`);
dirCase("truncated JSON file", { "fist.json": '{"a": {"labels": ["fist"]' });
dirCase("empty file", { "fist.json": "" });
dirCase("file with BOM", { "fist.json": "﻿" + JSON.stringify({ a: { labels: ["fist"], hand_landmarks: [good()] } }) });
dirCase("README.json / manifest.json in dir", { "manifest.json": { sha: "x" }, "fist.json": { a: { labels: ["fist"], hand_landmarks: [good()] } } });
dirCase("all files 'fist' labels but every hand empty []", { "fist.json": { a: { labels: ["fist", "fist"], hand_landmarks: [[], []] } } }, (r) => `skipped=${r.skipped} n=${r.gestures.fist.n} recall=${r.gestures.fist.recall}`);
dirCase("uppercase FIST.JSON", { "FIST.json": { a: { labels: ["fist"], hand_landmarks: [good()] } } });
// main(): exit codes
const run = (argv) => { const log = console.log, err = console.error; console.log = console.error = () => {}; let code, thrown; try { code = E.main(argv); } catch (e) { thrown = e.message; } console.log = log; console.error = err; return thrown ? `THROWS ${thrown.slice(0, 60)}` : `exit ${code}`; };
const empty = mk({}), part = mk({ "fist.json": { a: { labels: ["fist"], hand_landmarks: [good()] } } });
note("main --dir empty dir", "exit-code", run(["--dir", empty]));
note("main --dir partial (1 of 40 classes)", "exit-code", run(["--dir", part]));
note("main --dir (no value)", "exit-code", run(["--dir"]));
note("main --dir <a file>", "exit-code", run(["--dir", join(part, "fist.json")]));
note("main --check (PR-only flag, master)", "exit-code", run(["--check"]));
// invalid-but-counted hands: what does the eval record for them?
const pred = (name, h) => { const r = E.countFile("fist", { x: { labels: ["fist"], hand_landmarks: [h] } }, {}, { noLandmarks: 0 }); note("prediction: " + name, "pred", JSON.stringify(r.conf.fist) + " skipped=" + r.skip.noLandmarks); };
pred("good fist-ish hand", good());
pred("strings", good().map(([x, y]) => [String(x), String(y)]));
pred("null coords", [...good().slice(0, 20), [null, null]]);
pred("1-array point", [...good().slice(0, 20), [0.5]]);
pred("-Infinity coord", JSON.parse('[' + good().map(([x, y]) => `[${x},${y}]`).slice(0, 20).join(",") + ',[-1e999,0]]'));
pred("3-D points", good().map(([x, y]) => [x, y, 0.1]));
pred("same degenerate hand, coords as strings (\"0\")", Array.from({ length: 21 }, () => ["0", "0"]));
pred("same degenerate hand, one coord null", [...Array.from({ length: 20 }, () => [0, 0]), [null, 0]]);
pred("all 21 points at (0,0)", Array.from({ length: 21 }, () => [0, 0]));

// last on purpose: this pollutes Object.prototype for the rest of the process
countCase("class __proto__.json (file name = class key)", L(["__proto__"], [good()]), "__proto__");
note("Object.prototype polluted afterwards", "check", JSON.stringify({}.none ?? null));
