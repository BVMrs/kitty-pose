// Usage: node peak.mjs <node args...>  — runs node with args, prints wall time, exit code and peak RSS (MB, sampled 20 ms).
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
const t0 = Date.now(); let peak = 0, err = "";
const c = spawn(process.execPath, process.argv.slice(2), { stdio: ["ignore", "ignore", "pipe"] });
c.stderr.on("data", (d) => (err += d));
const statm = ["", "proc", String(c.pid), "statm"].join("/");
const iv = setInterval(() => { try { peak = Math.max(peak, +readFileSync(statm, "utf8").split(" ")[1] * 4); } catch {} }, 20);
c.on("close", (rc, sig) => { clearInterval(iv); console.log(`rc=${rc ?? sig} wall=${((Date.now() - t0) / 1000).toFixed(1)}s peakRSS=${Math.round(peak / 1024)}MB ${err.split("\n").find((l) => /Error|heap/.test(l))?.slice(0, 90) ?? ""}`); });
