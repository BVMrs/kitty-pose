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
  try { return { code: main(["--check", "--thresholds", f, "--dir", FIX]), msg }; }
  finally { console.error = err; console.log = log; rmSync(dir, { recursive: true, force: true }); }
}
const MEETS = { decided: true, classes: { like: { min_recall: 1 }, fist: { min_recall: 1 } },
  distinct: { max_rate: 0.5 }, no_gesture: { max_rate: 0 } };

test("--check: exit 0 when every bound is met", () => assert.equal(check(MEETS).code, 0));
test("--check: exit 1 naming the violated class and rate", () => {
  let r = check({ ...MEETS, classes: { ...MEETS.classes, call: { min_recall: 1.01 } } });
  assert.equal(r.code, 1);
  assert.match(r.msg, /FAIL call: recall 1\.000 < min 1\.01/);
  assert.doesNotMatch(r.msg, /FAIL like/);
  r = check({ ...MEETS, distinct: { max_rate: 0.4 } });
  assert.equal(r.code, 1);
  assert.match(r.msg, /FAIL distinct/);
});
test("--check: exit 3 when decided is false or absent", () => {
  assert.equal(check({ ...MEETS, decided: false }).code, 3);
  const r = check({});
  assert.equal(r.code, 3);
  assert.match(r.msg, /agreed/);
});
test("--check: a bound on a class that is not mapped fails", () => {
  assert.equal(check({ ...MEETS, classes: { dislike: { min_recall: 0 } } }).code, 1);
});
test("--split rejects unknown splits", () => assert.equal(main(["--split", "train"]), 2));
