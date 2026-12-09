import { run } from "./harness.mjs";
const out = {};
await run({ netUp: true, go: async (c) => {
  await c.tick();
  await c.els["#start"].listeners.click(); await c.tick();
  console.log("after start: wakeLock requests", c.wl.requests, "held", c.wl.held);
  // spec: the UA releases a screen wake lock when the document becomes hidden
  c.g.document.hidden = true; c.wl.held = false;
  c.docL.visibilitychange.forEach((f) => f());
  c.g.document.hidden = false;
  c.docL.visibilitychange.forEach((f) => f());
  await c.tick();
  console.log("after hide+show: wakeLock requests", c.wl.requests, "held", c.wl.held);
  console.log("track listeners ended/mute registered by app:", c.tracks.some((t) => t.onended || t.addEventListener) );
}});
