import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main } from "../demo/eval-hagrid.js";

// --check exit codes on the committed fixture (test/fixtures/hagrid: 3 synthetic hands per class, no download).
const FIX = new URL("./fixtures/hagrid", import.meta.url).pathname;
function check(t) {
  const dir = mkdtempSync(join(tmpdir(), "thr-")), f = join(dir, "t.json");
  writeFileSync(f, JSON.stringify(t));
  const err = console.error, log = console.log; let msg = "";
  console.error = (m) => { msg += m + "\n"; }; console.log = () => {};
  try { return { code: main(["--dir", FIX, "--check", f]), msg }; }
  finally { console.error = err; console.log = log; rmSync(dir, { recursive: true, force: true }); }
}
const tol = { recallDrop: 0, falseTriggerRise: 0 };
const MEETS = { tolerance: tol, recall: { thumbsUp: 1, fist: 1 }, falseTrigger: { distinct: 0.5, noGesture: 0 } };

test("--check: exit 0 when every bound is met", () => assert.equal(check(MEETS).code, 0));
test("--check: exit 1 naming the violated bound", () => {
  let r = check({ ...MEETS, recall: { ...MEETS.recall, shaka: 1.01 } });
  assert.equal(r.code, 1);
  assert.match(r.msg, /FAIL recall shaka/);
  assert.doesNotMatch(r.msg, /FAIL recall thumbsUp/);
  r = check({ ...MEETS, falseTrigger: { distinct: 0.4, noGesture: 0 } });
  assert.equal(r.code, 1);
  assert.match(r.msg, /FAIL false trigger distinct/);
});
test("--split rejects unknown splits", () => assert.equal(main(["--split", "train"]), 2));
