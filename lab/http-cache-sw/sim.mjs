// Model of the browser HTTP cache under the site's real `cache-control: max-age=600` (see headers-output.txt) in
// front of sw.js networkFirst (default fetch cache mode). An entry is fetched at time a and served from the HTTP cache
// without any network request while now - a < 600 s; a hit does not refresh `a`. A deploy at time D replaces the file.
// For a user who opens the app at random times (exponential gaps, mean m), what share of the FIRST visit after a
// deploy runs old code, and how late is the new code, as a function of m?
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32); }
const R = rng(7), FRESH = 600;
const exp = (mean) => -mean * Math.log(1 - R());
function trial(mean) {
  let t = 0, a = -Infinity; const D = 3600 * 24 * 3;           // deploy at day 3
  while (true) {
    t += exp(mean);
    if (t < D) { if (t - a >= FRESH) a = t; continue; }
    // first visit after the deploy
    const stale = t - a < FRESH && a < D;
    return { stale, lag: stale ? a + FRESH - t : 0 };
  }
}
const N = 200000, rows = [];
for (const [label, mean] of [["2 min", 120], ["5 min", 300], ["10 min", 600], ["30 min", 1800], ["1 h", 3600], ["1 day", 86400]]) {
  let s = 0, lag = 0; for (let i = 0; i < N; i++) { const r = trial(mean); s += r.stale; lag += r.lag; }
  rows.push({ "mean gap": label, "first post-deploy visit runs old code": (100 * s / N).toFixed(1) + " %", "mean extra wait if old (s)": s ? Math.round(lag / s) : 0 });
}
console.table(rows);
// The same model for the install: sw.js `V` bump -> install -> cache.addAll(SHELL) with default cache mode.
// New-V cache holds old bytes iff the install happens < 600 s after the last network fetch of that file and after the deploy.
// Deploy-then-self-test: the owner loads the site at L, merges at L+d, reloads at L+d+e. Old code is served iff e+d < 600.
for (const total of [60, 180, 300, 540, 660]) console.log(`owner: load, deploy, reload ${total} s after the load -> ${total < FRESH ? "OLD code (and new V cache filled with old bytes)" : "new code"}`);
