// Real-Chromium layout measurement of the unmodified app at phone viewports (Playwright 1.49 device sizes).
// usage: CHROMIUM=... node lab/layout-real/measure.mjs [--fix FILE.css] [--shots DIR] > out.json
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cdp, evaluate, findExe, serve } from "../../demo/face-dump.mjs";

const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const fix = arg("--fix") ? readFileSync(arg("--fix"), "utf8") : "", shots = arg("--shots");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// [name, width, height, tab?, safe area top/bottom/left/right]. "app" = Home Screen (full screen, safe areas),
// "tab" = Safari with toolbars (Playwright viewport; safe-area top/bottom are taken by the toolbars).
const V = [
  ["iPhone 15 app", 393, 852, 0, [59, 34, 0, 0]], ["iPhone 14 app", 390, 844, 0, [47, 34, 0, 0]],
  ["iPhone 13 mini app", 375, 812, 0, [50, 34, 0, 0]], ["iPhone 15 Pro Max app", 430, 932, 0, [59, 34, 0, 0]],
  ["iPhone SE3 app", 375, 667, 0, [20, 0, 0, 0]],
  ["iPhone 15 tab", 393, 659, 1], ["iPhone 14 tab", 390, 664, 1], ["iPhone 13 mini tab", 375, 629, 1],
  ["iPhone 15 Pro Max tab", 430, 739, 1], ["Pixel 7 tab", 412, 839, 1], ["Galaxy S9+ tab", 320, 658, 1], ["iPhone SE1 tab", 320, 568, 1],
  ["iPhone 15 landscape tab", 734, 343, 1, [0, 21, 59, 59]], ["iPhone 14 landscape app", 844, 390, 0, [0, 21, 47, 47]],
  ["iPhone SE1 landscape tab", 568, 320, 1], ["Pixel 7 landscape tab", 863, 360, 1],
];

const PAGE = `(async (tab) => {
  const { MEMES } = await import("./memes.js"), { catSVG } = await import("./cats.js");
  await document.fonts.ready;
  const $ = (s) => document.querySelector(s), R = (e) => e.getBoundingClientRect();
  const inter = (a, b) => ({ left: Math.max(a.left, b.left), right: Math.min(a.right, b.right), top: Math.max(a.top, b.top), bottom: Math.min(a.bottom, b.bottom) });
  const area = (r) => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
  const textRect = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
  const win = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  // start screen, as a first-time visitor sees it (tab: persist() refused, so the Home Screen hint shows too)
  $("#intro").hidden = false; $("#homeHint").hidden = !tab;
  const btn = R($("#start")), hit = document.elementFromPoint((btn.left + btn.right) / 2, (btn.top + btn.bottom) / 2);
  const ic = R($(".intro-card"));
  const intro = { startVisible: +(area(inter(btn, win)) / area(btn)).toFixed(2), startHit: hit === $("#start"), cardTop: Math.round(ic.top), cardBottom: Math.round(ic.bottom) };
  // can a user who scrolls get to the bottom edge of the button?
  $("#start").scrollIntoView({ block: "nearest" });
  const s = R($("#start"));
  intro.reach = document.elementFromPoint((s.left + s.right) / 2, s.bottom - 4) === $("#start");
  $("#intro").hidden = true;
  const cat = $("#cat"), memes = [];
  for (const m of MEMES) {
    cat.classList.toggle("photo", !!m.img);
    cat.innerHTML = m.img ? '<img src="' + m.img + '" alt="">' : catSVG(m.cat, "ginger");
    $("#caption").textContent = m.caption;
    $("#hint").textContent = m.id === "stare" ? "try: " + MEMES.map((x) => x.hint).sort((a, b) => b.length - a.length)[0] : m.hint;
    let c;
    if (m.img) {
      const i = cat.querySelector("img"); await i.decode();
      const b = R(i), s = Math.min(b.width / i.naturalWidth, b.height / i.naturalHeight), w = i.naturalWidth * s, h = i.naturalHeight * s;
      c = { left: b.left + (b.width - w) / 2, top: b.top + (b.height - h) / 2 }; c.right = c.left + w; c.bottom = c.top + h;
    } else {
      const svg = cat.querySelector("svg"), rs = [...svg.children].map(R).filter((r) => r.width && r.height);
      c = { left: Math.min(...rs.map((r) => r.left)), top: Math.min(...rs.map((r) => r.top)), right: Math.max(...rs.map((r) => r.right)), bottom: Math.max(...rs.map((r) => r.bottom)) };
      c = inter(c, R(svg));   // the svg clips to its own box: only count what the card / window cut on top of that
    }
    const vis = inter(inter(c, R($(".card"))), win);
    memes.push({ id: m.id, photo: !!m.img, h: Math.round(c.bottom - c.top), cut: +(1 - area(vis) / area(c)).toFixed(3),
      caption: +(area(inter(vis, textRect($("#caption")))) / area(c)).toFixed(3), hint: +(area(inter(vis, textRect($("#hint")))) / area(c)).toFixed(3) });
  }
  return { intro, cam: Math.round(R($(".cam")).height), camW: Math.round(R($(".cam")).width), card: Math.round(R($(".card")).height),
    scrollH: document.documentElement.scrollHeight, shutterVisible: +(area(inter(R($("#snap")), win)) / area(R($("#snap")))).toFixed(2), memes };
})`;

const srv = await serve(ROOT), base = `http://127.0.0.1:${srv.address().port}/`;
const tmp = mkdtempSync(join(tmpdir(), "layout-"));
const proc = spawn(findExe("CHROMIUM", ["chromium"]), ["--headless=new", "--no-first-run", `--user-data-dir=${tmp}`, "--remote-debugging-port=0", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const port = await new Promise((r, j) => {
  let e = "";
  proc.stderr.on("data", (d) => { e += d; const m = new RegExp("DevTools listening on ws://[^:]+:(\\d+)").exec(e); if (m) r(+m[1]); });
  proc.on("close", () => j(new Error(e.slice(-300))));
});
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
const c = await cdp(page.webSocketDebuggerUrl);
await Promise.all(["Runtime.enable", "Page.enable", "Network.enable"].map((m) => c.send(m)));
await c.send("Network.setBypassServiceWorker", { bypass: true });
const out = { browser: (await c.send("Browser.getVersion")).product, fix: !!fix, views: {} };
if (shots) mkdirSync(shots, { recursive: true });
for (const [n, [name, width, height, tab, sa = [0, 0, 0, 0]]] of V.entries()) {
  await c.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true });
  await c.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: sa[0], bottom: sa[1], left: sa[2], right: sa[3] } });
  await c.send("Page.navigate", { url: `${base}index.html?v=${n}` });
  for (let i = 0; i < 100 && !(await evaluate(c, `document.readyState === "complete" && location.search === "?v=${n}"`)); i++) await sleep(100);
  await sleep(400);
  if (fix) await evaluate(c, `document.head.append(Object.assign(document.createElement("style"), { textContent: ${JSON.stringify(fix)} })); 1`);
  out.views[name] = { width, height, ...(await evaluate(c, `${PAGE}(${!!tab})`)) };
  if (shots) {
    const snap = async (tag, js) => {
      await evaluate(c, js); await sleep(400);
      writeFileSync(join(shots, `${name.replaceAll(" ", "-")}-${tag}.png`), Buffer.from((await c.send("Page.captureScreenshot", {})).data, "base64"));
    };
    await snap("intro", `document.querySelector("#intro").hidden = false; 1`);
    await snap("shocked", `document.querySelector("#intro").hidden = true; const k = document.querySelector("#cat"); k.classList.add("photo"); k.innerHTML = '<img src="assets/shocked.jpg">'; document.querySelector("#caption").textContent = "WHAT THE—"; 1`);
  }
}
console.log(JSON.stringify(out));
c.close(); proc.kill(); srv.close(); await sleep(500); rmSync(tmp, { recursive: true, force: true }); process.exit(0);
