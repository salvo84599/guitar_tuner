// Does the tuner read real-sounding strings steadily, quickly and safely?   node tests/sound/tuner.js
const fs=require('fs'),path=require('path'),{R,OPEN,ROOMS,scene,cents,load,check}=require('./strings');
const {PitchEngine}=load('engine.js','PitchEngine');
const run=(x,ref,target=0)=>{const e=new PitchEngine(R,OPEN),out=[];for(let i=e.size;i<x.length;i+=800){const h=e.feed(x.subarray(i-e.size,i),i/R*1000,target);if(h)out.push([i/R,cents(h,ref)])}return out};
// How often the display changes its mind by more than 3 cents.
const reversals=a=>{let dir=0,ext=a[0][1],n=0;for(const [,v] of a){if(!dir){if(Math.abs(v-ext)>3){dir=Math.sign(v-ext);ext=v}}else if((v-ext)*dir>0)ext=v;else if(Math.abs(v-ext)>3){dir=-dir;ext=v;n++}}return n};
const q=(v,p)=>[...v].sort((a,b)=>a-b)[Math.floor(v.length*p)];

for(const room of ['clean','real'])for(const [mode,target] of [['one string',1],['any string',0]]){
  const err=[],first=[];let turns=0,lost=0;
  for(let s=0;s<6;s++)for(const truth of [-18,-3,6,22]){
    const out=run(scene(s,()=>truth,{...ROOMS[room],plucks:[.4]}),OPEN[s],target&&OPEN[s]),a=out.filter(p=>p[0]>.7&&p[0]<2.9);
    if(a.length<20){lost++;continue}
    err.push(...a.map(p=>Math.abs(p[1]-truth)));turns+=reversals(a);first.push(out[0][0]-.4);
  }
  check(`${room} room, ${mode}: typical error in cents`,q(err,.5).toFixed(2),q(err,.5)<2);
  check(`${room} room, ${mode}: 95% of readings within`,q(err,.95).toFixed(1),q(err,.95)<6);
  check(`${room} room, ${mode}: changes of direction in 24 notes`,turns,turns<=4);
  check(`${room} room, ${mode}: first reading after a pluck, seconds`,q(first,.5).toFixed(2),q(first,.5)<.4);
  check(`${room} room, ${mode}: notes missed`,lost,lost===0);
}

// A whole session: pluck, turn the peg while it rings, pluck again.
const dir=path.join(__dirname,'../.scenes');fs.mkdirSync(dir,{recursive:true});
const peg=t=>{let v=-45;for(const p of [.4,1.7,3,4.3])v+=11.25*Math.min(1,Math.max(0,(t-p-.6)/.3));return v};
for(let s=0;s<6;s++){
  const x=scene(s,peg,{...ROOMS.real,len:9,plucks:[.4,1.7,3,4.3,5.6,6.9]}),out=run(x,OPEN[s],OPEN[s]),end=out.filter(p=>p[0]>6);
  fs.writeFileSync(path.join(dir,`session${s}.f32`),Buffer.from(x.buffer));                 // also used by the page tests
  check(`tuning session ${OPEN[s]} Hz: changes of direction`,reversals(out),reversals(out)<=3);
  check(`tuning session ${OPEN[s]} Hz: worst reading at the end, cents`,Math.max(...end.map(p=>Math.abs(p[1]))).toFixed(1),end.every(p=>Math.abs(p[1])<9));
}

// Safety: plucking another string must never read as the chosen one being out of tune. That is how strings snap.
let misleading=0,readings=0;
for(let s=0;s<6;s++)for(const off of [0,-45,20]){
  const x=scene(s,()=>off,{...ROOMS.real,plucks:[.4],len:2.5});
  for(let t=0;t<6;t++)if(t!==s)for(const [,v] of run(x,OPEN[t],OPEN[t])){
    const c=Math.abs(v-1200)<100?v-1200:v,hz=OPEN[t]*2**(v/1200);readings++;
    if(!(Math.abs(c)>150&&OPEN.some((o,k)=>k!==t&&Math.abs(cents(hz,o))<60)))misleading++;
  }
}
check(`wrong string plucked: misleading readings of ${readings}`,misleading,misleading===0);
