// usage: node summarize.mjs RESULT.json  -> per-class detection rate and gesture firing, aspect 1 and true image aspect
const rows = JSON.parse((await import("node:fs")).readFileSync(process.argv[2], "utf8"));
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const by = {};
for (const r of rows) (by[r.cls] ??= []).push(r);
const pct = (a, b) => (b ? (100 * a / b).toFixed(0) : "-").padStart(4) + " %";
console.log("class  n  detected  | mapped: recall(of all) recall(of detected) | fires, true aspect (none/other gestures)");
for (const [c, rs] of Object.entries(by)) {
  const det = rs.filter((r) => r.n > 0), want = MAP[c];
  const fired = {}; for (const r of rs) fired[r.g] = (fired[r.g] || 0) + 1;
  const hit = (k) => rs.filter((r) => r[k] === want).length, hitD = (k) => det.filter((r) => r[k] === want).length;
  console.log(c.padEnd(6), String(rs.length).padStart(3), pct(det.length, rs.length),
    want ? `| ${want.padEnd(8)} asp1 ${pct(hit("g1"), rs.length)}/${pct(hitD("g1"), det.length)}  true ${pct(hit("g"), rs.length)}/${pct(hitD("g"), det.length)}` : "|",
    "|", JSON.stringify(fired));
}
