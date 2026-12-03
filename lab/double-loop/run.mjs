// Model of app.js loop()/visibilitychange (lines 101-119, 278-281), driven by a fake requestVideoFrameCallback clock.
// Same control flow as the app; DOM/MediaPipe replaced by counters. Run: node lab/double-loop/run.mjs
function sim({ hiddenFires, hideMs, cycles, fps = 30 }) {
  const dt = 1000 / fps;
  let t = 0, running = true, hidden = false, detects = 0, lastTs = -1;
  const q = [];                       // pending rVFC callbacks: due time
  const schedule = () => q.push(t + dt);
  function loop() {
    if (!running) return;
    const now = t;
    if (now !== lastTs) { lastTs = now; detects++; }   // 1 face + 1 hand detect per pass
    schedule();
  }
  const hide = () => { hidden = true; running = false; };
  const show = () => { hidden = false; if (!running) { running = true; loop(); } };
  loop();
  const perSec = (ms) => { const d0 = detects, t0 = t; run(ms); return ((detects - d0) * 1000) / (t - t0) / fps; };
  function run(ms) {
    const end = t + ms;
    while (t < end) {
      t += 1;
      for (let i = q.length - 1; i >= 0; i--) if (q[i] <= t) {
        if (hidden && !hiddenFires) { q[i] = t + dt; continue; }   // page hidden: callback deferred, stays pending
        q.splice(i, 1); loop();
      }
    }
  }
  const out = [perSec(2000)];
  for (let c = 0; c < cycles; c++) { hide(); run(hideMs); show(); out.push(perSec(2000)); }
  return { chains: q.length, loopsPerFrame: out.map((x) => +x.toFixed(2)) };
}
for (const hiddenFires of [false, true])
  for (const hideMs of [10, 50, 5000])
    console.log(`rVFC ${hiddenFires ? "keeps firing" : "paused"} while hidden, hidden ${hideMs} ms, 4 app switches:`, JSON.stringify(sim({ hiddenFires, hideMs, cycles: 4 })));
