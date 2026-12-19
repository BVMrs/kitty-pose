// usage: node lab/csp-vendor/scan.mjs   (from repo root). Static scan: does anything in vendor/ JS need a capability the page CSP denies?
import { readFileSync } from "node:fs";
const csp = readFileSync("index.html", "utf8").match(/Content-Security-Policy" content="([^"]+)"/)[1];
const files = ["vendor/vision_bundle.mjs", "vendor/wasm/vision_wasm_internal.js", "vendor/wasm/vision_wasm_nosimd_internal.js", "app.js", "sw.js"];
const probes = {
  "eval(": /(^|[^\w.$])eval\(/g,
  "Function ctor": /new Function\(|[^\w.$]Function\(/g,
  "javascript: URL": /javascript:/g,
  "Worker ctor": /new Worker\(/g,
  "importScripts": /importScripts\(/g,
  "script element": /createElement\("script"\)/g,
  "fetch(": /[^\w.$]fetch\(/g,
  "XMLHttpRequest": /XMLHttpRequest/g,
  "WebSocket/EventSource": /new (WebSocket|EventSource)\(/g,
  "sendBeacon": /sendBeacon/g,
  "createObjectURL": /createObjectURL/g,
  "WebAssembly.instantiate/compile": /WebAssembly\.(instantiate|compile)/g,
  "absolute http(s) URL": /https?:\/\/(?!www\.w3\.org)[\w.-]+/g,
};
console.log("CSP:", csp, "\n");
for (const f of files) {
  const s = readFileSync(f, "utf8");
  console.log(f.padEnd(44), Object.entries(probes).map(([k, re]) => [k, (s.match(re) || []).length]).filter(([, n]) => n).map(([k, n]) => `${k}=${n}`).join("  "));
}
