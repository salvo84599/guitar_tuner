"""Usage: python3 tools/shapes.py songbook.pdf
Read each chord's fingering from the songbook diagrams: six strings, low to high; x = not played."""
import json,re,sys
from pathlib import Path
import pymupdf
SRC=Path(__file__).parent.parent/'src'
from collections import Counter,defaultdict
d=pymupdf.open(sys.argv[1]);songs=json.load(open(SRC/'songs.json'))
seen=defaultdict(Counter);fing=defaultdict(Counter)
for s in songs:
    pg=d[s['p']-1];dr=pg.get_drawings();spans=[x for b in pg.get_text('dict')['blocks'] if b['type']==0 for l in b['lines'] for x in l['spans']]
    leg=[x for x in spans if 'no finger' in x['text']][0]['bbox'][1];want=set(s['c'].split())
    for n in [x for x in spans if x['text'].strip() in want and abs(x['size']-16)<.2 and x['bbox'][3]<leg]:
        cx=(n['bbox'][0]+n['bbox'][2])/2;y0=n['origin'][1]
        near=[g for g in dr if abs((g['rect'].x0+g['rect'].x1)/2-cx)<34 and y0<g['rect'].y1<y0+85]
        v=sorted({round(g['rect'].x0,1) for g in near if g['type']=='s' and g['rect'].width<.1 and g['rect'].height>35})
        if len(v)!=6: seen[n['text'].strip()]['?%d'%len(v)]+=1;continue
        top=min(g['rect'].y0 for g in near if g['type']=='s' and g['rect'].width<.1 and g['rect'].height>35);bot=max(g['rect'].y1 for g in near if g['type']=='s' and g['rect'].width<.1 and g['rect'].height>35);step=(bot-top)/4
        base=1
        for x in spans:
            m=re.match(r'starts at fret (\d+)',x['text'].strip())
            if m and abs((x['bbox'][0]+x['bbox'][2])/2-cx)<34 and y0<x['origin'][1]<y0+95: base=int(m[1])
        f=[0]*6;idx=lambda x:min(range(6),key=lambda j:abs(v[j]-x))
        for g in near:
            r=g['rect'];c=g.get('color')
            if g['type']=='s' and c and c[0]>.7 and c[1]<.3 and r.y1<top+1: f[idx((r.x0+r.x1)/2)]='x'
        for g in near:
            r=g['rect']
            if g['type']!='f' or r.y0<top-2 or r.height<6: continue
            fr=int(((r.y0+r.y1)/2-top)//step)+base
            if r.width>13:
                for j in range(6):
                    if r.x0<v[j]<r.x1 and f[j]!='x': f[j]=max(f[j],fr)
            else: j=idx((r.x0+r.x1)/2);f[j]=max(fr,f[j] if f[j]!='x' else 0)
        seen[n['text'].strip()][','.join(map(str,f))]+=1
        fg=[]
        for g in near:
            r=g['rect']
            if g['type']!='f' or r.y0<top-2 or r.height<6: continue
            fr=int(((r.y0+r.y1)/2-top)//step)+base;num=[x['text'].strip() for x in spans if x['text'].strip() in '1234' and r.x0<(x['bbox'][0]+x['bbox'][2])/2<r.x1 and r.y0<(x['bbox'][1]+x['bbox'][3])/2<r.y1]
            js=[j for j in range(6) if r.x0<v[j]<r.x1] if r.width>13 else [idx((r.x0+r.x1)/2)]
            fg.append((js[0],js[-1],fr,int(num[0]) if num else 0))
        fing[n['text'].strip()][json.dumps(sorted(fg))]+=1
P={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11};Q={'':(0,4,7),'m':(0,3,7),'7':(0,4,7,10),'dim':(0,3,6),'dim7':(0,3,6,9)}
out={}
for k,c in sorted(seen.items()):
    m=re.match(r'([A-G])([b#]?)(.*)',k);root=(P[m[1]]+(m[2]=='#')-(m[2]=='b'))%12;f=c.most_common(1)[0][0].split(',')
    pcs={(o+int(x))%12 for o,x in zip((4,9,2,7,11,4),f) if x!='x'};need={(root+i)%12 for i in Q[m[3]]}
    note='' if pcs==need else f'  extra {[(p-root)%12 for p in pcs-need]} missing {[(p-root)%12 for p in need-pcs]}'
    print(k,dict(c),note);out[k]=[-1 if x=='x' else int(x) for x in f]


F={k:json.loads(c.most_common(1)[0][0]) for k,c in fing.items()}
print('inconsistent',[k for k,c in fing.items() if len(c)>1],'no number',[k for k,v in F.items() if any(x[3]==0 for x in v)])
book={k:[out[k],F[k]] for k in out}
# The songbook uses 38 chords. Complete the set of 48, so any song can change key.
book['Ab7']=[[4,6,4,5,4,4],[[0,5,4,1],[1,1,6,3],[3,3,5,2]]]
N=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];same={0:'Eb',1:'E',2:'D'}   # diminished shapes repeat every three frets
for i,n in enumerate(N): book.setdefault(n+'dim',book[same[i%3]+'dim'])
assert all(n+q in book for n in N for q in('','m','7','dim'))
json.dump(book,open(SRC/'chordbook.json','w'),separators=(',',':'))
