import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";

const root = new URL("../vendor/", import.meta.url);
const readme = readFileSync(new URL("README.md", root), "utf8");
// Table rows: | path | sha256 | ...
const rows = [...readme.matchAll(/^\|\s*`([^`]+)`\s*\|\s*`([0-9a-f]{64})`/gm)].map((m) => [m[1], m[2]]);

const walk = (d, p = "") => readdirSync(new URL(d, root), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(d + e.name + "/", p + e.name + "/") : [p + e.name]));

test("every vendored file matches the sha256 in vendor/README.md", () => {
  assert.ok(rows.length >= 9, "README lists the files");
  for (const [f, sha] of rows)
    assert.equal(createHash("sha256").update(readFileSync(new URL(f, root))).digest("hex"), sha, f);
});

test("vendor/README.md lists every file under vendor/", () => {
  const listed = rows.map((r) => r[0]).sort();
  const actual = walk("").filter((f) => f !== "README.md" && !f.startsWith("LICENSE")).sort();
  assert.deepEqual(listed, actual);
  assert.ok(statSync(new URL("LICENSE-mediapipe.txt", root)).size > 0);
});
