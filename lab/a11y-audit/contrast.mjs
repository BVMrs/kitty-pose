// WCAG 2.x contrast for every text/background pair in style.css (values copied from it; run: node contrast.mjs)
const hex = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16));
const lin = c => { c/=255; return c<=.03928 ? c/12.92 : ((c+.055)/1.055)**2.4; };
const L = rgb => .2126*lin(rgb[0])+.7152*lin(rgb[1])+.0722*lin(rgb[2]);
const over = (fg,a,bg) => fg.map((v,i)=>v*a+bg[i]*(1-a));
const cr = (a,b) => { const [x,y]=[L(a),L(b)].sort((p,q)=>q-p); return (x+.05)/(y+.05); };
const bg=hex('#16121c'), card=hex('#fff3e0'), dlg=hex('#201a28'), pic=hex('#2b2333');
const introBg = over([10,8,14],.86,bg);
const rows = [
 ['hint 13px on card',            hex('#7a6656'), card, 13],
 ['.small 13px on intro scrim',   hex('#b9adc4'), introBg, 13],
 ['.err 14px on intro scrim',     hex('#ff9b8a'), introBg, 14],
 ['ghost btn "done" 14px on dialog', hex('#b9adc4'), dlg, 14],
 ['h3 13px muted on dialog',      hex('#b9adc4'), dlg, 13],
 ['meta small 12px on .pic',      hex('#b9adc4'), pic, 12],
 ['.btn.sm "pick" 14px ink on #2b2333', hex('#f6f1ea'), pic, 14],
 ['primary btn 16px',             hex('#2a1d14'), hex('#ffb547'), 16],
 ['score row.on accent on scrim',  hex('#ffb547'), over([0,0,0],.6,[128,128,128]), 11],
 ['score text ink on scrim over mid-grey video', hex('#f6f1ea'), over([0,0,0],.6,[128,128,128]), 11],
 ['score text ink on scrim over white video',    hex('#f6f1ea'), over([0,0,0],.6,[255,255,255]), 11],
 ['status 12px white on .45 black over white video', hex('#ffffff'), over([0,0,0],.45,[255,255,255]), 12],
 ['status 12px white on .45 black over mid-grey',    hex('#ffffff'), over([0,0,0],.45,[128,128,128]), 12],
 ['status 12px white on .45 black over bright wall (230)', hex('#ffffff'), over([0,0,0],.45,[230,230,230]), 12],
 ['round btn icon card on #2a1d14', card, hex('#2a1d14'), 24],
];
for (const [n,f,b,px] of rows) { const r=cr(f,b); const need = px>=24?3:4.5; console.log(r.toFixed(2).padStart(6), r>=need?'ok  ':'FAIL', `(need ${need})`, n); }
// tap targets: .btn.sm padding 7+7, font 14px, line-height normal ~1.21 (Inter/system) ; lh 1.4 inherited? button doesn't inherit line-height -> normal
for (const lh of [1.15,1.21,1.4]) console.log('btn.sm height at line-height', lh, '=', (14+14*lh).toFixed(1), 'px (Apple 44, WCAG2.2 AA 24, AAA 44)');
console.log('checkbox 20px; swatch 44px (ok); round 52 (ok); shutter 74 (ok)');
