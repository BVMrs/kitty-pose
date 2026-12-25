// Two one-frame blips 60 s apart switch the meme. usage: node repro.mjs [memes.js variant]
const { createChooser } = await import(process.argv[2] ?? "../../memes.js");
const base = { face: true, jawOpen:0, eyeWide:0, blink:0, squint:0, smile:0, frown:0, browInnerUp:0, browOuterUp:0, browUp:0, browDown:0, gazeSide:0, roll:0, yaw:0,
  thumbsUp:0, pointing:0, openPalm:0, twoPalms:0, fist:0, shaka:0, handAtChin:0, handsUp:0, anyHand:0 };
// fist held; jaw .445 makes angry-fist ~.98 vs fistbump ~.0
const fist = { ...base, anyHand:1, fist:1 };
const c = createChooser(); let t = 0; const step = (f) => { c.step(f, t); t += 33; };
for (let i=0;i<60;i++) step({ ...fist, jawOpen:0.29 });
console.log("start", c.current);
const near = { ...fist, jawOpen: 0.315 };
const spike = { ...fist, jawOpen: 0.35 };
let flips=[]; const run=(f,n,tag)=>{for(let i=0;i<n;i++){const b=c.current;step(f); if(c.current!==b) flips.push(`${tag}@${t-33}ms ->${c.current}`);}};
run(near,30,"settle"); console.log("pre", c.current, c.ema.fistbump.toFixed(3), c.ema["angry-fist"].toFixed(3)); run(spike,1,"spike1"); run(near,1800,"near60s"); run(spike,1,"spike2"); run(near,60,"after");
console.log(c.current, flips);
