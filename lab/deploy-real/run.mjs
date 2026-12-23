// What does one deploy cost a returning user, and which code do they then run? Real Chromium, the real app and sw.js,
// served from a temp copy by a local server that copies GitHub Pages: max-age, ETag "mtime-size" and Last-Modified
// stamped with the DEPLOY time on every file (changed or not), 304 on a matching validator, gzip.
// usage: CHROMIUM=... node lab/deploy-real/run.mjs [variant...] > results.json     variants: master nocache vendorcache
// UPGRADE=1 installs master first and ships the variant in the deploy (the path real users take).
// STABLE=1 gives unchanged files an unchanged ETag (what a content-hashing host would do), as a control.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { cdp, evaluate, findExe } from "../../demo/face-dump.mjs";
import { VARIANTS } from "./variants.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const WORK = join(ROOT, ".agent-work/deploy-real");
const STABLE = !!process.env.STABLE;
const UPGRADE = !!process.env.UPGRADE;    // UPGRADE=1: install master's sw.js first, the variant arrives WITH the deploy
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg",
  ".gif": "image/gif", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
const NOGZIP = new Set([".jpg", ".gif", ".png", ".woff2"]);       // what the live host sends uncompressed
const zipped = new Map();

function pages(dir, maxAge) {
  const state = { stamp: Math.floor(Date.now() / 1000) - 3600, log: [] };
  const srv = createServer((req, res) => {
    const p = new URL(req.url, "http://x").pathname.slice(1) || "index.html";
    let body;
    try { body = readFileSync(join(dir, p)); } catch { res.writeHead(404).end(); return; }
    const hash = createHash("sha1").update(body).digest("hex");
    const etag = STABLE ? `"${hash}"` : `"${state.stamp.toString(16)}-${body.length.toString(16)}"`;
    const head = { "cache-control": `max-age=${maxAge}`, etag, "content-type": MIME[extname(p)] ?? "application/octet-stream" };
    if (!STABLE) head["last-modified"] = new Date(state.stamp * 1000).toUTCString();
    if (req.headers["if-none-match"]?.replace("W/", "") === etag) { state.log.push([p, 304, 0]); res.writeHead(304, head).end(); return; }
    if (!NOGZIP.has(extname(p))) {
      if (!zipped.has(hash)) zipped.set(hash, gzipSync(body));
      body = zipped.get(hash); head["content-encoding"] = "gzip";
    }
    state.log.push([p, 200, body.length]);
    res.writeHead(200, { ...head, "content-length": body.length }).end(body);
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r({ srv, state })));
}

async function browser(profile) {
  const proc = spawn(findExe("CHROMIUM", ["chromium", "google-chrome"]), ["--headless=new", "--no-first-run", `--user-data-dir=${profile}`,
    "--remote-debugging-port=0", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disk-cache-size=500000000", "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"] });
  const port = await new Promise((r, j) => {
    let err = "";
    proc.stderr.on("data", (d) => { err += d; const m = /DevTools listening on ws:..[^:]+:(\d+)/.exec(err); if (m) r(+m[1]); });
    proc.on("close", () => j(new Error(err.slice(-500))));
  });
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
  const c = await cdp(page.webSocketDebuggerUrl);
  await c.send("Page.enable");
  return { c, stop: async () => { c.close(); proc.kill(); await new Promise((r) => (proc.exitCode !== null ? r() : proc.on("close", r))); } };
}

const marker = (dir, n) => {          // every "deploy" changes app.js; __ver says which app.js the page executed
  const f = join(dir, "app.js");
  writeFileSync(f, readFileSync(f, "utf8").replace(/\nwindow\.__ver = \d+;\n$/, "") + `\nwindow.__ver = ${n};\n`);
};
const STATE = `(async () => {
  const r = await navigator.serviceWorker.getRegistration(), names = await caches.keys(), cached = {};
  for (const n of names) { const m = await (await caches.open(n)).match("app.js"); if (m) cached[n] = +/__ver = (\\d+)/.exec(await m.text())?.[1]; }
  return { ver: window.__ver ?? null, active: r?.active?.state ?? null, busy: !!(r?.installing || r?.waiting), names, cached };
})()`;

// Open the app as a user would (fresh navigation), wait for the page and any worker install to go quiet.
async function visit(c, url, state) {
  await c.send("Page.navigate", { url: "about:blank" });
  await sleep(200);
  const from = state.log.length;
  await c.send("Page.navigate", { url });
  let s, quiet = 0, seen = -1;
  for (const t0 = Date.now(); quiet < 8;) {
    await sleep(500);
    s = await evaluate(c, STATE).catch(() => null);
    const ok = s && s.ver && s.active === "activated" && !s.busy && state.log.length === seen;
    quiet = ok ? quiet + 1 : 0; seen = state.log.length;
    if (Date.now() - t0 > 120000) throw new Error("visit did not settle: " + JSON.stringify(s));
  }
  const log = state.log.slice(from), full = log.filter((l) => l[1] === 200);
  const vendor = full.filter((l) => l[0].startsWith("vendor/"));
  return { ran: s.ver, caches: s.names, cached: s.cached, requests: log.length, full: full.length, notModified: log.length - full.length,
    bytes: full.reduce((a, l) => a + l[2], 0), vendorBytes: vendor.reduce((a, l) => a + l[2], 0) };
}

async function scenario(variant, { bump, late }) {
  mkdirSync(WORK, { recursive: true });
  const tmp = mkdtempSync(join(WORK, "s-")), dir = join(tmp, "site");
  for (const f of ["index.html", "style.css", "app.js", "memes.js", "cats.js", "crop.js", "sw.js", "manifest.webmanifest", "icon.svg", "assets", "vendor"])
    cpSync(join(ROOT, f), join(dir, f), { recursive: true });
  const sw = join(dir, "sw.js");
  const original = readFileSync(sw, "utf8");
  if (!UPGRADE) writeFileSync(sw, VARIANTS[variant](original));
  marker(dir, 1);
  const { srv, state } = await pages(dir, late ? 5 : 600);      // late = the deploy is older than the freshness window
  const url = `http://127.0.0.1:${srv.address().port}/?cpu`;
  const b = await browser(join(tmp, "profile"));
  try {
    const first = await visit(b.c, url, state);
    await visit(b.c, url, state);                       // now controlled by the worker
    marker(dir, 2);
    if (UPGRADE) writeFileSync(sw, VARIANTS[variant](original));
    if (bump) writeFileSync(sw, readFileSync(sw, "utf8").replace(/const V = "kitty-v(\d+)"/, (_, n) => `const V = "kitty-v${+n + 1}"`));
    state.stamp += 1800;
    if (late) await sleep(6000);
    const a = await visit(b.c, url, state);
    if (late) await sleep(6000);
    const second = await visit(b.c, url, state);
    return { variant, bump, late, firstInstall: first, afterDeploy: a, next: second };
  } finally {
    await b.stop(); srv.close(); srv.closeAllConnections();
    rmSync(tmp, { recursive: true, force: true });
  }
}

const out = [];
for (const v of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VARIANTS))
  for (const bump of UPGRADE ? [true] : [false, true]) for (const late of [false, true]) {
    const r = await scenario(v, { bump, late }); out.push(r);
    const f = (x) => `ran v${x.ran} ${x.full}x200 ${x.notModified}x304 ${(x.bytes / 1e6).toFixed(2)}MB (vendor ${(x.vendorBytes / 1e6).toFixed(2)})`;
    console.error(`${v} bump=${bump} late=${late}\n   first: ${f(r.firstInstall)}\n   after: ${f(r.afterDeploy)}\n   next:  ${f(r.next)}  caches ${JSON.stringify(r.next.cached)}`);
  }
console.log(JSON.stringify(out, null, 1));
process.exit(0);
