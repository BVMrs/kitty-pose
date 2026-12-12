// usage: node run.mjs Y4M META.json OUT.json   (CHROMIUM env or PATH). Real app (index.html?cpu) in headless Chromium at 390x844,
// fake camera = the y4m from build-y4m.py; records every detection (image index from the stamp, chosen meme, hand/face features).
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cdp, evaluate, findExe, serve } from "../../demo/face-dump.mjs";
const [y4m, metaPath, out] = process.argv.slice(2);
const meta = JSON.parse(readFileSync(metaPath, "utf8"));
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chromium = findExe("CHROMIUM", ["chromium", "chromium-browser", "google-chrome"]);
const tmp = mkdtempSync(join(tmpdir(), "e2e-"));
const srv = await serve(ROOT);
const hook = `(() => {
  const kt = window.__kt = { frames: [] }; let cx;
  globalThis.kittyTrace = (fr, hr, current, now) => {
    const v = document.querySelector("#video"); cx ||= new OffscreenCanvas(${meta.W}, 16).getContext("2d", { willReadFrequently: true });
    cx.drawImage(v, 0, v.videoHeight - 16 * v.videoHeight / ${meta.H}, v.videoWidth, 16 * v.videoHeight / ${meta.H}, 0, 0, ${meta.W}, 16);
    const px = cx.getImageData(0, 0, ${meta.W}, 16).data; let i = 0;
    for (let b = 0; b < 12; b++) if (px[(8 * ${meta.W} + b * 16 + 8) * 4] > 128) i |= 1 << b;
    kt.frames.push({ i, now, cur: current, hands: (hr.landmarks || []).map((h) => h.map((p) => [p.x, p.y, p.z])),
      face: !!(fr.faceBlendshapes && fr.faceBlendshapes[0]), vw: v.videoWidth, vh: v.videoHeight,
      b: fr.faceBlendshapes?.[0] ? fr.faceBlendshapes[0].categories.map((c) => +c.score.toFixed(4)) : null });
  };
})();`;
const browser = spawn(chromium, ["--headless=new", "--no-first-run", `--user-data-dir=${join(tmp, "p")}`, "--remote-debugging-port=0",
  "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`,
  "--autoplay-policy=no-user-gesture-required", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--window-size=390,844", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const port = await new Promise((r, j) => { let e = ""; browser.stderr.on("data", (d) => { e += d; const m = /DevTools listening on ws:..[^:]+:(\d+)/.exec(e); if (m) r(+m[1]); }); browser.on("close", () => j(new Error(e.slice(-300)))); });
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
const c = await cdp(page.webSocketDebuggerUrl);
const errors = [], hosts = new Set(), posts = [];
c.on((m, p) => {
  if (m === "Runtime.exceptionThrown") errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
  if (m === "Network.requestWillBeSent") { const u = new URL(p.request.url); if (u.protocol.startsWith("http")) hosts.add(u.host); if (p.request.method === "POST") posts.push(p.request.url); }
});
await Promise.all(["Runtime.enable", "Network.enable", "Page.enable"].map((m) => c.send(m)));
await c.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await c.send("Page.addScriptToEvaluateOnNewDocument", { source: hook });
await c.send("Page.navigate", { url: `http://127.0.0.1:${srv.address().port}/index.html?cpu` });
const deadline = Date.now() + 40 * 60e3;
while (await evaluate(c, `performance.getEntriesByType("resource").filter((e) => e.name.endsWith(".task") && e.responseEnd > 0).length`) < 2) {
  if (Date.now() > deadline) throw new Error("models did not download");
  await sleep(250);
}
await evaluate(c, `document.querySelector("#start").click()`);
const total = meta.items.length, frames = []; let last = -1, loops = 0, nextLog = 0;
while (Date.now() < deadline) {
  await sleep(1000);
  const got = await evaluate(c, `window.__kt.frames.splice(0)`);
  for (const f of got) {
    if (f.i >= total) continue;
    if (f.i < last - 5) loops++;       // the fake camera looped
    if (loops) break;
    last = f.i; frames.push(f);
  }
  if (loops) break;
  if (frames.length >= nextLog) { console.error("image", last, "of", total, "detections", frames.length); nextLog += 200; }
}
writeFileSync(out, JSON.stringify({ meta: { fps: meta.fps, K: meta.K, W: meta.W, H: meta.H }, items: meta.items, errors, hosts: [...hosts].sort(), posts, frames }));
console.log("detections", frames.length, "errors", errors.length, "hosts", [...hosts].join(","), "posts", posts.length);
browser.kill(); srv.close(); rmSync(tmp, { recursive: true, force: true }); process.exit(0);
