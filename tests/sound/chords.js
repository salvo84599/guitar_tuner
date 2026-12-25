// Does the chord listener know good chords from bad ones?   node tests/sound/chords.js   (takes several minutes)
const fs=require('fs'),{R,SRC,rnd,gau,load,check}=require('./strings');
const {ChordListener:CL,ChordFollower:CF}=load('chords.js','ChordListener,ChordFollower');
const S6=Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(SRC+'/chordbook.json'))).map(([k,v])=>[k,v[0]])),thin=n=>Object.fromEntries(Object.entries(S6).map(([k,v])=>[k,v.slice(6-n)]));
const G={gl1:[[45,50,55,60,64,69],S6],guitar:[[40,45,50,55,59,64],S6],loog:[[55,59,64],thin(3)],'toy-uke':[[67,60,64,69],thin(4)]};
const report=[];
const pl0=n=>{const a=n.map((v,i)=>i).filter(i=>n[i]!==null);return a[Math.floor(rnd()*a.length)]},pct=(a,b)=>b?Math.round(100*a/b)+'%':'-';
function strum(notes,o={}){const N=Math.round(.62*R),x=new Float32Array(N),all=(rnd()-.5)*24;let t0=0;
 notes.forEach((n,s)=>{t0+=.006+.012*rnd();if(n===null)return;const f=440*2**((n-69+(all+(rnd()-.5)*14+(o.off?.[s]||0))/100)/12),amp=.05*(.55+.65*rnd()),pos=.15+.25*rnd(),B=4e-5;
  for(let k=1;k<=9;k++){const fk=k*f*Math.sqrt(1+B*k*k);if(fk>9000)break;const A=amp*Math.abs(Math.sin(Math.PI*k*pos))/k**1.05*(1/(1+(130/fk)**2))*(.6+.8*rnd()),T=(1.1-.0008*f)/(1+.45*(k-1)),w=6.28318*fk/R;let ph=rnd()*6.28;
   for(let i=Math.round(t0*R);i<N;i++){const t=i/R-t0;x[i]+=A*Math.exp(-t/T)*Math.sin(ph);ph+=w}}});
 let b=0;for(let i=0;i<N;i++){b=.985*b+.015*gau();x[i]+=(o.noise??.0012)*(b*4+.35*gau())}return x}
for(const [g,[open,sh]] of Object.entries(G)){const l=new CL(R,open,sh),names=Object.keys(sh),same=(a,b)=>a&&String(sh[a])===String(sh[b]);
 const c={n:0,ok:0,named:0,conf:{},false:{}},m={n:0,flag:0},f={n:0,flag:0,wrongname:0},w={n:0,fooled:0},t={q:0,tn:0,tok:0,gn:0,gbad:0,n:0,ok:0,m:0,f:0,fn:0,w:0,named:0};
 for(const name of names)for(let r=0;r<2;r++){const notes=sh[name].map((x,s)=>x<0?null:open[s]+x);const song=[name,...Array.from({length:4},()=>names[Math.floor(rnd()*names.length)])];
  const h=x=>l.hear(x.subarray(x.length-l.size),song);
  let q=h(strum(notes));c.n++;const T=x=>l.hear(x.subarray(x.length-l.size),song,name),bad=q=>!same(q.name,name)||q.missed||q.problems.length>0;{const x=strum(notes);let k=0;const e=x.subarray(0,Math.round(.24*R));if(same(l.quick(e,song),name))t.q++;}{const s1=pl0(notes),d=rnd()<.5?-30:30,off=[];off[s1]=d;const Q=[0,1,2].map(()=>h(strum(notes,{off})).tuning?.find(z=>z.string===s1)).filter(Boolean);if(Q.length>1){t.tn++;const md=Q.map(z=>z.cents).sort((a,b)=>a-b)[1];if(Math.abs(md)>20&&md*d>0)t.tok++}const G=[0,1,2].map(()=>h(strum(notes)).tuning||[]);for(let z=0;z<open.length;z++){const v=G.map(g=>g.find(y=>y.string===z)?.cents).filter(y=>y!==undefined).sort((a,b)=>a-b);if(v.length>1){t.gn++;if(Math.abs(v[1])>20)t.gbad++}}}let tq=T(strum(notes));t.n++;if(!bad(tq))t.ok++;if(same(q.name,name)){c.named++;if(!q.problems.length)c.ok++;else for(const p of q.problems)c.false[p.kind]=(c.false[p.kind]||0)+1}else c.conf[name+'>'+q.name]=(c.conf[name+'>'+q.name]||0)+1;
  // mute one string
  const pl=notes.map((n,s)=>s).filter(s=>notes[s]!==null),ms=pl[Math.floor(rnd()*pl.length)];q=h(strum(notes.map((n,s)=>s===ms?null:n)));m.n++;if(bad(T(strum(notes.map((n,s)=>s===ms?null:n)))))t.m++;if(!same(q.name,name)||q.problems.length)m.flag++;
  // lift one finger
  const fr=pl.filter(s=>sh[name][s]>0);if(fr.length){const s0=fr[Math.floor(rnd()*fr.length)];q=h(strum(notes.map((n,s)=>s===s0?open[s]:n)));f.n++;{const q=T(strum(notes.map((n,s)=>s===s0?open[s]:n)));if(bad(q)){t.f++;if(q.problems.some(p=>p.string===s0))t.named++}}if(!same(q.name,name)||q.problems.length)f.flag++}
  // a different chord entirely, never called this one
  const o=names[Math.floor(rnd()*names.length)];if(!same(o,name)){q=h(strum(sh[o].map((x,s)=>x<0?null:open[s]+x)));w.n++;if(!bad(T(strum(sh[o].map((x,s)=>x<0?null:open[s]+x)))))t.w++;if(same(q.name,name)&&!q.problems.length)w.fooled++}}
 report.push([g,c,m,f,w,t]);console.log(g,'| right chord recognised',pct(c.named,c.n),'marked right',pct(c.ok,c.n),JSON.stringify(c.false),'| muted string noticed',pct(m.flag,m.n),'| lifted finger noticed',pct(f.flag,f.n),'| other chord passed as right',pct(w.fooled,w.n));console.log('   practising: marked right',pct(t.ok,t.n),'muted noticed',pct(t.m,m.n),'lifted noticed',pct(t.f,f.n),'and names the string',pct(t.named,f.n),'other chord passed',pct(t.w,w.n));console.log('   first guess at 0.24 s right',pct(t.q,t.n),'| string 30c out: measurable',pct(t.tn,t.n),'caught',pct(t.tok,t.tn),'| good string accused',pct(t.gbad,t.gn));}
for(const [g,c,m,f,w,t] of report){
  check(`${g}: right chord recognised`,pct(c.named,c.n),c.named/c.n>.97);
  check(`${g}: good chord marked right`,pct(c.ok,c.n),c.ok/c.n>.93);
  check(`${g}: other chord passed as right`,w.fooled+t.w,w.fooled+t.w===0);
  check(`${g}: lifted finger noticed`,pct(f.flag,f.n),f.flag/f.n>.8);
  check(`${g}: string 30 cents out caught`,pct(t.tok,t.tn),t.tok/t.tn>.9);
  check(`${g}: tuned string accused`,pct(t.gbad,t.gn),t.gbad/t.gn<.02);
}
// follow along: a player strumming through random songs, with and without singing
const songs=JSON.parse(fs.readFileSync(SRC+'/songs.json'));
for(const voice of [0,.02])for(const [g,[open,sh]] of Object.entries(G).slice(0,3)){let right=0,tot=0,lag=[],extra=0,steps=0;for(let r=0;r<10;r++){const set=songs[Math.floor(rnd()*songs.length)].c.split(' ').slice(0,6);if(set.length<2)continue;const seq=[];while(seq.length<14){const c=set[Math.floor(rnd()*set.length)];if(!seq.length||String(sh[c])!==String(sh[seq[seq.length-1]]))seq.push(c)}
 const beat=.55,per=4,x=new Float32Array(Math.round((seq.length*per*beat+1)*R));const pre=new Float32Array(Math.round(.62*R));
 seq.forEach((c,i)=>{for(let b=0;b<per;b++){const st=strum(sh[c].map((f,s)=>f<0?null:open[s]+f),{noise:0});const a=Math.round((.3+(i*per+b)*beat)*R);for(let k=0;k<st.length&&a+k<x.length;k++)x[a+k]+=st[k]*(k>.55*R?Math.max(0,1-(k-.55*R)/(.07*R)):1)}});
 let ph=0;for(let i=0;i<x.length;i++){const t=i/R,f0=220*2**(Math.round(4*Math.sin(t*1.7)+3*Math.sin(t*.6))/12);ph+=6.283*f0*(1+.01*Math.sin(35*t))/R;x[i]+=voice*(Math.sin(ph)+.6*Math.sin(2*ph)+.4*Math.sin(3*ph))*(Math.sin(t*5)>-.4?1:0)+gau()*.0006}
 const l=new CL(R,open,sh),fo=new CF(seq,(a,b)=>String(sh[a])===String(sh[b]));for(let i=l.quickSize;i<x.length;i+=2880){if(fo.hear(l.fits(x.subarray(i-l.quickSize,i)))){const due=.3+fo.at*per*beat;lag.push(i/R-due)}if(i%14400<2880){const want=Math.min(seq.length-1,Math.floor((i/R-.3-.35)/(per*beat)));if(want>=0){tot++;if(fo.at===want)right++}}}}
 lag.sort((a,b)=>a-b);check(`follow along, ${g}${voice?', singing':''}: share of time on the right chord`,(right/tot).toFixed(2),right/tot>.88);console.log('  ',g,voice?'with singing':'no singing','| on the right chord',pct(right,tot),'| typical delay',lag[lag.length>>1]?.toFixed(2)+'s','early',lag.filter(v=>v<-.05).length,'of',lag.length)}
{const l=new CL(R,G.gl1[0],S6);let n=0;for(let i=0;i<60;i++)if(l.hear(new Float32Array(16384).map(()=>gau()*.01),['C']).name)n++;check('noise mistaken for a chord',n,n===0)}
