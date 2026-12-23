// usage: node summarize.mjs *.json -> per run: first/last values and the JS-heap slope per detection over the 2nd half
import { readFileSync } from "node:fs";
for (const f of process.argv.slice(2)) {
  const { mode, samples: s, errors } = JSON.parse(readFileSync(f, "utf8"));
  const a = s.find((x) => x.n > 0), z = s.at(-1), h = s.slice(s.length >> 1);
  const mx = h.reduce((t, x) => t + x.n, 0) / h.length, my = h.reduce((t, x) => t + x.heapMB, 0) / h.length;
  const slope = h.reduce((t, x) => t + (x.n - mx) * (x.heapMB - my), 0) / h.reduce((t, x) => t + (x.n - mx) ** 2, 0);
  const range = (k) => { const v = s.filter((x) => x.n > 0 && x[k] !== undefined).map((x) => x[k]); return v.length ? `${Math.min(...v)}-${Math.max(...v)}` : "n/a"; };
  console.log(`${f} [${mode}] ${(z.t / 60).toFixed(1)} min, ${z.n} detections, ${z.switches} switches, ${z.actions} UI actions, ${errors.length} errors
  heap ${a.heapMB} -> ${z.heapMB} MB, 2nd-half slope ${Math.round(slope * 1e6)} B/detection
  nodes ${range("nodes")}, listeners ${range("listeners")}, blob URLs ${range("urls")}, live tracks ${range("live")} (created ${z.tracks})
  tree RSS ${a.rssMB} -> ${z.rssMB} MB; wasm MB ${range("wasmMB")} in ${range("wasmN")} memories`);
}
