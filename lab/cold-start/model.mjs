// Cold-start model: bytes (measured with curl -I, Accept-Encoding br,gzip, 2026-12-08) over throttled profiles.
// Fair-share bandwidth between parallel streams; each new host costs DNS+TLS (~3 RTT), each request 1 RTT.
const MB = 1e6;
const items = [ // [name, bytes, host, startsAfter]
  ["app shell (html/css/js/cats/memes)", 0.06*MB, "self", null],
  ["vision_bundle.mjs (br)", 33801, "jsdelivr", "shell"],
  ["wasm loader js (br)", 45305, "jsdelivr", "bundle"],
  ["wasm (br)", 2005451, "jsdelivr", "bundle"],
  ["face model (raw)", 3758596, "gcs", "shell"],
  ["hand model (raw)", 7819105, "gcs", "shell"],
];
const profiles = { "slow 3G 0.4Mbps/400ms":[0.4,400], "Lighthouse slow 4G 1.6Mbps/150ms":[1.6,150], "4G 9Mbps/70ms":[9,70], "wifi 30Mbps/30ms":[30,30] };
const T_INIT = 0.6; // s, assumed CPU wasm compile + 2 landmarkers create (unmeasured)
function sim(mbps, rttms) {
  const bw = mbps*1e6/8, rtt = rttms/1000;
  // phase 1: shell from self (1 conn setup 3 RTT + 1 req + transfer)
  let t = 3*rtt + rtt + 0.06*MB/bw;
  // phase 2: models (gcs, 3rtt+rtt) in parallel with bundle->wasm chain (jsdelivr). Fair-share fluid sim.
  const flows = [
    {n:"face", rem:3758596, start:t+4*rtt}, {n:"hand", rem:7819105, start:t+4*rtt},
    {n:"bundle", rem:33801, start:t+4*rtt}, ];
  const chain = {n:"wasm", rem:2005451+45305, start:null};
  let now = t, done = {};
  const active = () => flows.filter(f=>f.rem>0 && f.start<=now+1e-12);
  while (flows.some(f=>f.rem>0) || chain.rem>0) {
    if (chain.start===null && flows[2].rem<=0) { chain.start = now + rtt; flows.push(chain); }
    const a = active();
    if (!a.length) { now = Math.min(...flows.filter(f=>f.rem>0&&f.start>now).map(f=>f.start)); continue; }
    const share = bw/a.length;
    const nextStart = flows.filter(f=>f.rem>0&&f.start>now).map(f=>f.start-now);
    const fin = a.map(f=>f.rem/share);
    const dt = Math.min(...fin, ...nextStart);
    for (const f of a) { f.rem -= share*dt; if (f.rem<=1) { f.rem=0; done[f.n]=now+dt; } }
    now += dt;
  }
  return { tModels: now, first: now + T_INIT, done };
}
console.log("bytes on cold start:", items.reduce((s,i)=>s+i[1],0)/MB, "MB;", "models share:", ((3758596+7819105)/items.reduce((s,i)=>s+i[1],0)*100).toFixed(0)+"%");
for (const [k,[m,r]] of Object.entries(profiles)) {
  const s = sim(m,r);
  console.log(k.padEnd(36), "downloads done", s.tModels.toFixed(1)+"s", " first detection ~", s.first.toFixed(1)+"s",
    " face", s.done.face.toFixed(1), "hand", s.done.hand.toFixed(1), "wasm", s.done.wasm.toFixed(1));
}
// split-the-bytes alternatives
const total = 3758596+7819105+2005451+45305+33801;
console.log("\nfloat16 hand model alone is", (7819105/total*100).toFixed(0)+"% of bytes; if hand loaded lazily (face first), face-only ready at:");
for (const [k,[m,r]] of Object.entries(profiles)) {
  const bw=m*1e6/8; const b=(3758596+2005451+45305+33801+0.06*MB); console.log(" ",k.padEnd(36),(8*r/1000+b/bw).toFixed(1)+"s");
}
