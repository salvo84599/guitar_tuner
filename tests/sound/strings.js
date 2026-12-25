// Simulated guitar strings: sharp attack, two slightly different vibrations, other strings humming, room noise and a voice.
const fs = require('fs'), path = require('path');
const R = 48000, SRC = path.join(__dirname, '../../src');
let seed=1;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32},gau=()=>Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(6.283*rnd());
const OPEN=[110,146.83,196,261.63,329.63,440];                 // Yamaha GL1
// one plucked nylon string with sharp attack, inharmonicity, two polarisations; cents(t)=peg position
function pluck(buf,t0,f0,cents,amp,o){const N=buf.length,B=4e-5,pos=.15+.2*rnd(),split=(rnd()-.5)*.5;
 for(let k=1;k<=8;k++){const A=amp*Math.abs(Math.sin(Math.PI*k*pos))/k**1.1*(k*f0<130?.25:k*f0<200?.6:1),T=(1.1-.0008*f0)/(1+.45*(k-1));
  for(const [w,sp] of [[.8,0],[.3,split]]){let ph=rnd()*6.28,f=0,e=0;for(let i=Math.round(t0*R);i<N&&i<(t0+4)*R;i++){const t=i/R-t0;
   if(i%16==0||!f){f=(k*f0*Math.sqrt(1+B*k*k)+sp)*2**((cents(i/R)+o.glide*Math.exp(-t/.12))/1200);e=A*w*Math.exp(-t/T)}ph+=6.28318530718*f/R;buf[i]+=e*Math.min(1,t/.004)*Math.sin(ph)}}}
 for(let i=0;i<.03*R;i++){const j=Math.round(t0*R)+i;if(j<N)buf[j]+=gau()*amp*.35*Math.exp(-i/R/.008)}}
function scene(si,cents,o){const x=new Float32Array(Math.round(R*(o.len||4.6))),f=OPEN[si];
 for(const t of o.plucks)pluck(x,t,f,cents,.06,o);
 OPEN.forEach((g,j)=>{if(j!=si)for(const t of o.plucks)pluck(x,t+.03,g,()=>(j*37%23)-11,.06*o.symp,{glide:0})});
 let b=0,ph=0;for(let i=0;i<x.length;i++){b=.985*b+.015*gau();const t=i/R;let voice=0;if(o.voice){const vf=230+40*Math.sin(5*t)+15*Math.sin(13*t);ph+=6.283*vf/R;voice=o.voice*(Math.sin(ph)+.6*Math.sin(2*ph)+.4*Math.sin(3*ph))*Math.max(0,Math.sin(4.4*t))}
  x[i]+=o.noise*(b*4+gau()*.35)+voice}
 // page filters are approximated by a one-pole lowpass
 let l=0;for(let i=0;i<x.length;i++){l+=.2*(x[i]-l);x[i]=l}return x}
const cents=(h,r)=>1200*Math.log2(h/r);
const load=(file,names)=>new Function(fs.readFileSync(path.join(SRC,file),'utf8')+`;return {${names}}`)();
const ROOMS={clean:{symp:0,noise:.0003,glide:0},real:{symp:.12,noise:.0012,glide:14},noisy:{symp:.15,noise:.003,glide:20,voice:.004}};
let failed=0;const check=(name,value,ok)=>{console.log(ok?'pass':'FAIL',name,value);if(!ok){failed++;process.exitCode=1}};
module.exports={R,SRC,OPEN,ROOMS,rnd,gau,pluck,scene,cents,load,check};
