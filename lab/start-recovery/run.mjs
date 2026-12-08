import { run } from "./harness.mjs";
const out = {};
// 1. models fail at page load (offline / CDN blip), network comes back, user taps Start again
out.offlineThenRetry = await run({ go: async (c) => {
  await c.tick();
  await c.els["#start"].listeners.click(); await c.tick();
  c.snap1 = { live: c.tracks.map((t) => t.live), err: c.els["#introErr"].textContent, introHidden: c.els["#intro"].hidden };
  c.net.up = true;
  await c.els["#start"].listeners.click(); await c.tick();
  console.log("1 after 1st tap:", JSON.stringify(c.snap1));
  console.log("1 after network back + 2nd tap: intro hidden =", c.els["#intro"].hidden, "| err =", c.els["#introErr"].textContent, "| live tracks =", c.tracks.map((t) => t.live));
}});
// 2. camera flip fails while running
let fail = false;
out.flipFail = await run({ netUp: true, camFail: () => fail, go: async (c) => {
  c.net.up = true; await c.tick();
  await c.els["#start"].listeners.click(); await c.tick();
  console.log("2 running; live tracks", c.tracks.map((t) => t.live));
  fail = true;
  await c.els["#flip"].listeners.click().catch((e) => console.log("2 flip handler rejected:", e.message)); await c.tick();
  console.log("2 after failed flip: live tracks", c.tracks.map((t) => t.live), "| intro hidden", c.els["#intro"].hidden, "| msg shown:", JSON.stringify(c.els["#introErr"]?.textContent ?? "(none)"));
}});
console.log("unhandled (1):", out.offlineThenRetry.unhandled, "\nunhandled (2):", out.flipFail.unhandled);
