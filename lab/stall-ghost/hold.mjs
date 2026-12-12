// Cost of the patch: a fist genuinely held 1.5 s with one stall in the middle. Time from pose start to fistbump.
const { createChooser } = await import(process.env.PATCHED ? "./memes-patched.mjs" : "../../memes.js");
const base = { face: 1, jawOpen: 0 }, fist = { ...base, fist: 1, anyHand: 1 };
for (const stall of [0, 100, 250, 500, 1000, 1900]) {
  const out = [];
  for (const at of [0, 60, 120, 200, 400]) {   // stall begins `at` ms after pose onset
    const c = createChooser(); let t = 1000, shown = null; const t0 = t;
    const step = (dt) => { t += dt; if (c.step(fist, t) && c.current === "fistbump" && shown === null) shown = t - t0; };
    let el = 0; while (el < at) { step(33); el += 33; }
    if (stall) step(stall);
    for (let i = 0; i < 60; i++) step(33);
    out.push(shown);
  }
  console.log("stall", String(stall).padStart(4), "ms at onset+[0,60,120,200,400] -> time to fistbump (ms):", out.join(", "));
}
