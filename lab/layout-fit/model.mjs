// Analytic model of style.css card row (grid rows 1fr 1fr auto, card margin-top:-18px, .cat.photo = min(92%, 52dvh) square,
// img object-fit:contain, card overflow:hidden, caption absolute y 10..54). No browser: CSS arithmetic only, so every number
// is an estimate of the spec layout, not a measurement. Standalone dvh = full screen height (black-translucent status bar).
// Tab dvh is an ASSUMPTION (Safari toolbars expanded); the standalone rows are the firmer ones.
import { readFileSync } from "node:fs";
const photos = { "angry-fist": [451, 443], "close-stare": [498, 337], crying: [720, 715], fistbump: [651, 720], hiss: [273, 273], "laugh-point": [220, 220],
  lookaway: [300, 424], point: [273, 273], pop: [720, 720], shaka: [498, 382], shocked: [335, 597], "side-eye": [335, 597], smile: [335, 597],
  smug: [473, 422], stare: [480, 640], think: [273, 273], wizard: [335, 597] };   // from `file assets/*`
const devices = [
  // name, W, dvh standalone, safeTop, safeBottom, dvh Safari tab (assumed)
  ["iPhone SE 3 375x667", 375, 667, 20, 0, 553],
  ["iPhone 13 mini 375x812", 375, 812, 50, 34, 670],
  ["iPhone 15 390x844", 390, 844, 47, 34, 700],
  ["iPhone 15 Pro Max 430x932", 430, 932, 59, 34, 780],
  ["Android 360x640", 360, 640, 24, 0, 520],
];
const out = [];
for (const [name, W, saH, top, sb, tabH] of devices) for (const [mode, H, st, b] of [["standalone", saH, top, sb], ["tab", tabH, 0, 0]]) {
  const bar = 10 + 74 + 12 + b, row = (H - st - bar) / 2, card = row + 18;
  const s = Math.min(W * .92, H * .52);
  let cropped = 0, capped = 0, worst = ["", 0];
  const per = {};
  for (const [id, [w, h]] of Object.entries(photos)) {
    const ih = s * Math.min(1, h / w) * (w >= h ? 1 : 1);      // contain in square s x s: portrait fills height, landscape fills width
    const ihh = h >= w ? s : s * h / w;
    const t = (card - ihh) / 2, bt = t + ihh;
    const clip = Math.max(0, -t) + Math.max(0, bt - card);
    const cap = Math.max(0, Math.min(54, bt) - Math.max(10, t));
    per[id] = [clip / ihh, cap / ihh];
    if (clip / ihh > worst[1]) worst = [id, clip / ihh];
  }
  const v = Object.values(per);
  out.push({ device: name, mode, cardH: Math.round(card), box: Math.round(s), "photos clipped >5%": v.filter((p) => p[0] > .05).length + "/17",
    "worst clip": `${worst[0]} ${(worst[1] * 100).toFixed(0)}%`, "mean caption cover": (v.reduce((a, p) => a + p[1], 0) / v.length * 100).toFixed(0) + "%" });
}
console.table(out);
