import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = read("index.html");
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? "";
const dir = (n) => csp.split(";").map((x) => x.trim().split(/\s+/)).find((d) => d[0] === n)?.slice(1) ?? [];

test("no-referrer meta present", () => assert.match(html, /<meta name="referrer" content="no-referrer">/));
test("privacy: the CSP allows no network origin but the page's own", () => {
  assert.doesNotMatch(csp, /https?:|\*/, "no remote origin or wildcard in the CSP");
  assert.deepEqual(dir("connect-src"), ["'self'"]);
  assert.deepEqual(dir("script-src"), ["'self'", "'wasm-unsafe-eval'"]);
  assert.deepEqual(dir("font-src"), ["'self'"]);
  assert.deepEqual(dir("default-src"), ["'none'"]);
});
test("script-src allows wasm but not unsafe-eval/inline", () => {
  const s = dir("script-src");
  assert.ok(s.includes("'wasm-unsafe-eval'"));
  assert.ok(!s.includes("'unsafe-eval'") && !s.includes("'unsafe-inline'"));
});
test("no https:// URL in the app files outside comments (everything is same-origin)", () => {
  for (const f of ["app.js", "sw.js", "index.html", "style.css", "memes.js", "cats.js", "crop.js"]) {
    const code = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/<!--[\s\S]*?-->/g, "").split("\n")
      .map((l) => l.replace(/(^|\s)\/\/.*$/, "")).join("\n");
    const urls = (code.match(/https?:\/\/[^\s"'<>)]+/g) ?? []).filter((u) => !/^https?:\/\/www\.w3\.org\/(2000\/svg|1999\/xlink)/.test(u));
    assert.deepEqual(urls, [], f);
  }
});
