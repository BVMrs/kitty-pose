import {readFileSync} from "node:fs";
const d=JSON.parse(readFileSync(".agent-work/e2e-out.json"));
const want={like:["thumbs"],call:["shaka"],fist:["fistbump","angry-fist"],one:["point","laugh-point"],palm:["stop"],stop:["stop"]};
const by={};for(const f of d.frames)(by[f.i]??=[]).push(f);
const ns=d.items.map(i=>(by[i.i]||[]).length).sort((a,b)=>a-b);
console.log("detections/image quartiles",ns[41],ns[82],ns[123],"max",ns.at(-1));
for(const min of [1,4,6]){let a=0,b=0;for(const i of d.items){const fs=by[i.i]||[];if(fs.length<min||!want[i.cls])continue;b++;if(want[i.cls].includes(fs.at(-1).cur))a++;}console.log("n>=",min,a+"/"+b);}
let same=0,tot=0,sameWrong=0,wrong=0;
for(const i of d.items){const fs=by[i.i]||[],pv=by[i.i-1]||[];if(!fs.length||!pv.length||!want[i.cls])continue;tot++;const f=fs.at(-1).cur,p=pv.at(-1).cur;const ok=want[i.cls].includes(f);if(!ok){wrong++;if(f===p)sameWrong++;}if(f===p)same++;}
console.log("mapped imgs",tot,"final==prev image final",same,"; wrong",wrong,"of which equal previous final",sameWrong);
