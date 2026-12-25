// The everyday check: a few seconds, harsher than real life. Random phones, rooms, noise, singing and playing mistakes.
//   node tests/sound/quick.js [path to another chords.js, to compare]
const fs=require('fs'),path=require('path'),SRC=path.join(__dirname,'../../src'),R=48000;
const file=process.argv[2]||path.join(SRC,'chords.js'),code=fs.readFileSync(file,'utf8');
const {ChordListener:CL,ChordFollower:CF,Profile:PF}=new Function(code+';return {ChordListener,ChordFollower,Profile:typeof Profile=="undefined"?null:Profile}')();
const book=JSON.parse(fs.readFileSync(path.join(SRC,'chordbook.json'))),S=Object.fromEntries(Object.entries(book).map(([k,v])=>[k,v[0]]));
const OPEN=[45,50,55,60,64,69];let seed=+process.argv[3]||5;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32},gau=()=>Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(6.283*rnd());
// a phone and room: uneven tone, echo, hiss, hum
const place=()=>({eq:Array.from({length:9},()=>gau()*5),echo:.25+.3*rnd(),hiss:.0015+.002*rnd(),hum:.002*rnd()});
const tone=(p,f)=>{const o=Math.max(0,Math.min(7.99,Math.log2(f/60)*1.25)),i=Math.floor(o),d=p.eq[i]+(p.eq[i+1]-p.eq[i])*(o-i);return 10**(d/20)/(1+(130/f)**2)};
function strum(x,at,name,p,loud=1,mute=0){const up=rnd()<.3,frets=S[name];let t=0;for(let q=0;q<6;q++){const s=up?5-q:q,f=frets[s];t+=.004+.012*rnd();if(f<0||rnd()<mute)continue;
 const hz=440*2**((OPEN[s]+f-69+(gau()*4)/100)/12),amp=loud*.05*(.4+.8*rnd()),pos=.12+.25*rnd();for(let k=1;k<=8;k++){const h=k*hz*Math.sqrt(1+4e-5*k*k),a=amp*Math.abs(Math.sin(Math.PI*k*pos))/k**1.05*tone(p,h),T=(.9-.0007*hz)/(1+.4*(k-1)),w=6.28318*h/R,d=Math.exp(-1/(T*R)),c=Math.cos(w)*d,e=Math.sin(w)*d;
 let re=a*Math.cos(rnd()*6),im=a*.7,i=Math.round((at+t)*R),end=Math.min(x.length,i+Math.round(1.3*R));for(;i<end;i++){x[i]+=im;const r=re*c-im*e;im=re*e+im*c;re=r}}
 for(let i=0;i<600;i++){const j=Math.round((at+t)*R)+i;if(j<x.length)x[j]+=gau()*amp*.4*Math.exp(-i/200)}}}
// playing the next chord stops the last one
function damp(x,at){const a=Math.round(at*R);for(let i=Math.max(0,a-1500);i<x.length;i++)x[i]*=i<a?1-(i-a+1500)/1500*.93:.07}
function room(x,p,voice=0){for(const d of [1487,2113,2903])for(let i=d;i<x.length;i++)x[i]+=p.echo*.35*x[i-d];let b=0,ph=0;for(let i=0;i<x.length;i++){const t=i/R;b=.97*b+.03*gau();let v=0;if(voice){const f=196*2**(Math.round(4*Math.sin(t*1.3)+3*Math.sin(t*.7))/12)*(1+.012*Math.sin(34*t));ph+=6.283*f/R;v=voice*(Math.sin(t*4)>-.5)*(Math.sin(ph)+.6*Math.sin(2*ph)+.4*Math.sin(3*ph)+.3*Math.sin(5*ph))}
 x[i]+=p.hiss*(gau()*.5+b*4)+p.hum*Math.sin(628.3*t)+v}return x}
const one=(name,p,mute=0)=>{const x=new Float32Array(26000);strum(x,.02,name,p,.6+.8*rnd(),mute);return room(x,p)};
const pct=(a,b)=>Math.round(100*a/b)+'%';let bad=0;const check=(n,v,ok)=>{console.log((ok?'pass ':'FAIL ')+n,v);if(!ok){bad++;process.exitCode=1}};
const t0=Date.now(),names=['G','C','D','Em','Am','A','E','Dm','F','E7','A7','D7','G7','Bm'],taught=['G','C','D','Em','Am'];
const res={before:[0,0],after:[0,0],new:[0,0],wrong:0,follow:[0,0],cal:[0,0],sing:[0,0]};
for(let k=0;k<2;k++){const p=place(),quiet=room(new Float32Array(16384),p);
 const make=pr=>{const l=new CL(R,OPEN,S,pr);if(l.learnNoise)for(let i=0;i<3;i++)l.learnNoise(room(new Float32Array(16384),p));return l},plain=make(null);let prof=null,cal=plain;
 if(PF){prof=PF.empty();for(const n of taught)for(let i=0;i<3;i++)PF.add(prof,n,plain.listen(one(n,p)).heard);PF.finish(prof,OPEN,S);cal=make(prof)}
 for(const n of names){const x=one(n,p),song=[n,...names.slice(0,4)],a=plain.hear(x,song).name===n,b=cal.hear(x,song);res.before[0]+=a;res.before[1]++;if(b.name===n)(taught.includes(n)?res.after:res.new)[0]++;(taught.includes(n)?res.after:res.new)[1]++}
 // follow a song: a repeat, a wrong chord, a skipped chord
 const loop=[['G','D','Em','C'],['Am','F','C','G'],['A','D','E','A7'],['Em','C','G','D']][k],seq=[...loop,...loop,loop[1],loop[3],...loop,...loop];
 const play=seq.map((c,i)=>({c,i}));play[5]={c:'Bm',i:5};play.splice(11,1);const beat=.5,x=new Float32Array(Math.round((play.length*beat*3+.6)*R));
 play.forEach((e,q)=>{for(let b=0;b<3;b++){const at=.2+(q*3+b)*beat;damp(x,at);strum(x,at,e.c,p,b?.7:1,.08)}});const dry=x.slice();
 for(const [key,l,voice] of [['follow',plain,0],['cal',cal,0],['sing',cal,.025]]){const y=room(dry.slice(),p,voice),f=new CF(seq,(a,b)=>String(S[a])===String(S[b]));
  for(let i=8192;i<y.length;i+=2400){{const g=(i/R-.2)%beat;f.hear(l.fits(y.subarray(i-8192,i)),g<.12?.3:1)}const q=Math.floor((i/R-.2-.35)/(3*beat));if(q>=0&&q<play.length&&(i/R-.2)%(3*beat)>.35){res[key][1]++;if(Math.abs(f.at-play[q].i)===0)res[key][0]++}}}}
console.log(`-- ${((Date.now()-t0)/1000).toFixed(1)} s`);
check('chord recognised, not calibrated',pct(...res.before),res.before[0]/res.before[1]>.6);
check('chord recognised, calibrated on it',pct(...res.after),res.after[0]/res.after[1]>=.9);
check('chord recognised, calibrated on others',pct(...res.new),res.new[0]/res.new[1]>=.85);
check('follow along on the right chord',pct(...res.follow),res.follow[0]/res.follow[1]>.6);
check('follow along, calibrated',pct(...res.cal),res.cal[0]/res.cal[1]>.6);
check('follow along, calibrated, singing',pct(...res.sing),res.sing[0]/res.sing[1]>.6);
