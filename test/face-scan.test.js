import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_LANDMARKS } from "../demo/face-trace.js";
import { NEED, auc, frameRows, geometry, scan } from "../demo/face-scan.mjs";

// Synthetic face, cheek width 1 (x 0..1): mouth corners `drop` below the lip centre.
function face({ drop = 0, gap = 0.3, open = 0.02 } = {}) {
  const lm = [];
  const set = (i, x, y) => { lm[i] = { x, y, z: 0 }; };
  set(234, 0, 0.5); set(454, 1, 0.5);
  set(13, 0.5, 0.7); set(14, 0.5, 0.7 + open); set(17, 0.5, 0.78); set(152, 0.5, 0.9);
  set(61, 0.35, 0.7 + open / 2 + drop); set(291, 0.65, 0.7 + open / 2 + drop);
  set(107, 0.5 - gap / 2, 0.35); set(336, 0.5 + gap / 2, 0.35);
  set(133, 0.4, 0.45); set(362, 0.6, 0.45);
  set(159, 0.3, 0.44); set(145, 0.3, 0.48); set(386, 0.7, 0.44); set(374, 0.7, 0.48);
  return lm;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("geometry on a synthetic face", () => {
  const g = geometry(face({ drop: 0.03 }));
  near(g.mouthCornerDrop, 0.03);
  near(g.mouthWidth, 0.3);
  near(g.mouthOpen, 0.02);
  near(g.lipToChin, 0.12);
  near(g.innerBrowRaise, 0.1);
  near(g.browGap, 0.3);
  near(g.eyeOpen, 0.04);
  // scale invariant: the same face twice as far away gives the same numbers
  near(geometry(face({ drop: 0.03 }).map((p) => p && { x: p.x / 2, y: p.y / 2, z: 0 })).mouthCornerDrop, 0.03);
  const missing = face(); delete missing[NEED[0]];
  assert.equal(geometry(missing), null);
});

test("auc: perfect, reversed, tied", () => {
  assert.equal(auc([3, 4], [1, 2]), 1);
  assert.equal(auc([1, 2], [3, 4]), 0);
  assert.equal(auc([1, 1], [1, 1]), 0.5);
});

const dumpOf = (name, faces) => ({ name, rows: frameRows({ clip: { video: [640, 640] }, landmarks: ALL_LANDMARKS, blendshapes: ["x"],
  frames: faces.map((lm) => ({ b: [0], lm: ALL_LANDMARKS.map((i) => (lm[i] ? [lm[i].x, lm[i].y, 0] : [0, 0, 0])) })) }) });

test("scan ranks the frown feature first; the neutral threshold is its most extreme neutral value", () => {
  const f = (...drops) => drops.map((drop) => face({ drop }));
  const res = scan([dumpOf("a-sad", f(0.02, 0.03, 0.004)), dumpOf("b-neutral", f(0, 0.005, -0.01)), dumpOf("c-smile", f(-0.03, -0.02))]);
  const top = res.find((r) => r.feature === "mouthCornerDrop");
  near(top.auc, 14 / 15);           // the 0.004 frame loses to the 0.005 neutral frame
  assert.equal(top.dir, "high");
  near(top.threshold, 0.005);
  near(top.sadHit, 2 / 3);          // 0.004 is inside the neutral range
  assert.equal(top.clipsHit, 1);
  assert.equal(top.neutralFrames, 3);
});

test("scan handles more neutral frames than a function call takes arguments", () => {
  const rows = Array.from({ length: 300_000 }, (_, i) => ({ frown: i / 1e6 }));
  const [r] = scan([{ name: "a-sad", rows: [{ frown: 1 }] }, { name: "b-neutral", rows }]);
  assert.equal(r.neutralFrames, 300_000);
  assert.equal(r.threshold, 299_999 / 1e6);
  assert.equal(r.sadHit, 1);
});

test("CLI rejects a --top that is not a positive integer and prints the usage", () => {
  const script = fileURLToPath(new URL("../demo/face-scan.mjs", import.meta.url));
  const dir = fileURLToPath(new URL("fixtures/face", import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [script, dir, ...args], { encoding: "utf8" });
  for (const args of [["--top"], ["--top", ""], ["--top", "abc"], ["--top", "0"], ["--top", "-3"], ["--top", "2.5"], ["--top", "Infinity"]]) {
    const r = run(...args);
    assert.equal(r.status, 2, args.join(" "));
    assert.match(r.stderr, /^usage: /, args.join(" "));
    assert.equal(r.stdout, "", args.join(" "));
  }
  const ok = run("--sad", "fear", "--neutral", "anger", "--top", "3");
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.stdout.trim().split("\n").length, 5); // 2 header lines + 3 features
});
