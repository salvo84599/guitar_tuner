"""Usage: python3 tools/songs_index.py songbook.pdf
Song list from the songbook's contents pages: titles, artists, chord names, level and page. No lyrics."""
import json, re, sys
from pathlib import Path
import pymupdf
d=pymupdf.open(sys.argv[1]); out=[]; group=artist=''
for p in range(15):
    words=sorted(d[p].get_text('words'),key=lambda w:(round(w[1]),w[0]))
    lines={}
    for w in words:
        y=next((k for k in lines if abs(k-w[3])<4),None)
        lines.setdefault(w[3] if y is None else y,[]).append(w)
    for y in sorted(lines):
        ws=sorted(lines[y],key=lambda w:w[0]); full=' '.join(w[4] for w in ws)
        if y>790: continue
        if full in("Children's and Christmas songs",'Grown-up songs'): group='kids' if full[0]=='C' else 'adults'; continue
        col=lambda a,b:' '.join(w[4] for w in ws if a<=w[0]<b)
        a,t,c,l,n=col(0,165),col(165,331),col(331,473),col(473,520),col(520,600)
        if not group or a=='Author': continue
        if n.isdigit():
            if a: artist=a
            out.append(dict(t=t,a=artist,c=c,l=l,p=int(n),g=group,na=bool(a)))
        else:
            if t: out[-1]['t']+=' '+t
            if c: out[-1]['c']+=' '+c
            if a: 
                artist+=' '+a
                out[-1]['a']=artist
bad=[]
for s in out:
    head=d[s['p']-1].get_text('text').replace('\n',' ')
    if s['t'][:18] not in head: bad.append(s)
    del s['na']
print(len(out),[s['p'] for s in out]==list(range(20,540)),{l:sum(s['l']==l for s in out) for l in('Easy','Medium','Hard')},'title mismatches',[(b['p'],b['t']) for b in bad][:6])
json.dump(out,open(Path(__file__).parent.parent/'src/songs.json','w'),ensure_ascii=False,separators=(',',':'))
