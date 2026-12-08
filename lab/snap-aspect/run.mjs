// What does snap() output? Uses the real snapCamera() from crop.js; H = cam height + 675 as in app.js.
import { snapCamera } from "../../crop.js";
const boxes = { // .cam client box (CSS px) guesses: portrait phones, with card below; landscape; tablet
  "phone 390x844, cam ~390x520": [390, 520], "phone 390x844, cam ~390x420": [390, 420],
  "phone 360x740, cam 360x400": [360, 400], "cam 390x300": [390, 300], "cam 390x844 (full)": [390, 844],
  "landscape 844x390 split (cam 422x390)": [422, 390], "tablet 820x1180 cam 820x600": [820, 600],
  "desktop 1280x720 cam 640x720": [640, 720], "hidden 0x0": [0, 0] };
console.log("box | W x H | H/W | 4:5=0.80 off | MPx | cam share of H");
for (const [n, [bw, bh]] of Object.entries(boxes)) {
  const c = snapCamera(1280, 720, bw, bh), H = c.height + 675, W = c.width;
  console.log(`${n} | ${W}x${H} | ${(H / W).toFixed(2)}→w/h ${(W / H).toFixed(2)} | ${((W / H / 0.8 - 1) * 100).toFixed(0)}% | ${(W * H / 1e6).toFixed(2)} | ${(c.height / H * 100).toFixed(0)}%`);
}
// which cam aspects give exactly 4:5 ?  W/(W/a+675)=0.8 -> 1080/(1080/a+675)=0.8 -> 1080/a = 675 -> a=1.6
console.log("4:5 only when cam aspect = 1.6 (the fallback); clamp range 0.75..2 gives w/h", 
  (1080/(1080/0.75+675)).toFixed(3), "to", (1080/(1080/2+675)).toFixed(3));
// CSS: main rows are minmax(0,1fr) minmax(0,1fr) auto -> cam gets (viewport - bar)/2. bar height assumed 70 or 100 px.
console.log("\nCSS-derived layout, cam = (vh - bar)/2 x vw:");
for (const [vw, vh] of [[390, 844], [393, 852], [360, 800], [430, 932], [375, 667]]) for (const bar of [70, 100]) {
  const ch = (vh - bar) / 2, c = snapCamera(1280, 720, vw, ch), H = c.height + 675;
  console.log(`${vw}x${vh} bar ${bar}: cam ${vw}x${ch} -> ${c.width}x${H} w/h ${(c.width / H).toFixed(3)} (${((c.width/H/0.8-1)*100).toFixed(0)}% vs 4:5)`);
}
