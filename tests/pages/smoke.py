"""Seconds, not minutes: do all three pages open, start the microphone and show no errors?   python3 tests/pages/smoke.py [--calibrate]"""
import asyncio, json, sys, time
from playwright.async_api import async_playwright
from common import ROOT, serve
t0=time.time(); fails=[]; server,URL=serve(); shots=ROOT/'tests/.scenes'; shots.mkdir(exist_ok=True)
MIC='''()=>{navigator.mediaDevices.getUserMedia=async()=>{const c=window.__c=new AudioContext(),d=c.createMediaStreamDestination(),b=c.createBuffer(1,96000,48000),n=b.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=(Math.random()-.5)*.003;const s=c.createBufferSource();s.buffer=b;s.loop=true;s.connect(d);s.start();
 window.strum=notes=>{const t=c.currentTime+.02;notes.forEach((m,q)=>{const f=440*2**((m-69)/12);for(let k=1;k<=7;k++){const o=c.createOscillator(),g=c.createGain(),a=.05/k**1.1/(1+(130/f/k)**2),z=t+q*.012;o.frequency.value=f*k;g.gain.setValueAtTime(0,z);g.gain.linearRampToValueAtTime(a,z+.004);g.gain.exponentialRampToValueAtTime(a*.02,z+2/(1+.3*k));o.connect(g).connect(d);o.start(z);o.stop(z+2.1)}})};return d.stream}}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        async def go(path,button,want):
            g=await b.new_page(viewport={'width':390,'height':700},device_scale_factor=2)
            g.on('pageerror',lambda e:fails.append(f'{path}: {e}'))
            await g.goto(URL+path); await g.evaluate(MIC)
            if button: await g.get_by_role('button',name=button,exact=True).click()
            try: await g.get_by_text(want).first.wait_for(timeout=3000)
            except Exception: fails.append(f'{path}: never showed "{want}"')
            if await g.evaluate('document.documentElement.scrollWidth')>390: fails.append(path+': too wide')
            await g.screenshot(path=str(shots/f'{path or "tuner"}.png')); return g
        t,s,c=await asyncio.gather(go('','Start Microphone','Pluck A2'),go('songs.html',None,'520 songs'),go('calibrate.html','Start','Stay quiet'))
        if '--calibrate' in sys.argv:
            book={k:v[0] for k,v in json.loads((ROOT/'src/chordbook.json').read_text()).items()}; O=[45,50,55,60,64,69]; n=0; log=[]
            for _ in range(60):
                title=await c.inner_text('#title')
                if title!=(log or [''])[-1]: log.append(title)
                if title.startswith('Pluck'): await c.evaluate('strum',[O[6-int(title.split()[-1])]]) if False else await c.evaluate('n=>strum(n)',[O[6-int(title.split()[-1])]])
                elif title.startswith('Strum'):
                    if not n: await c.screenshot(path=str(shots/'cal-strum.png'))
                    n+=1; await c.evaluate('n=>strum(n)',[o+f for o,f in zip(O,book[title.split()[-1]]) if f>=0])
                elif title.startswith('Stay'): await c.wait_for_timeout(1500); continue
                else: break
                await c.wait_for_timeout(1500)
            print(log); print(await c.inner_text('#result'))
            await c.screenshot(path=str(shots/'cal-end.png'))
            async with c.expect_download() as d: await c.get_by_role('button',name='Save the recording').click()
            await (await d.value).save_as(str(shots/'cal.wav')); prof=await c.evaluate("JSON.parse(localStorage.getItem('sound-gl1'))"); print({k:prof[k] for k in('enough','gate','room','loud')},{k:v['n'] for k,v in prof['chords'].items()},len(json.dumps(prof)),'bytes')
            if not log[-1].startswith('It '): fails.append('calibration ended with '+log[-1])
        await b.close()
asyncio.run(main())
print('\n'.join('FAIL '+f for f in fails) or 'pass all three pages',f'({time.time()-t0:.0f} s)'); sys.exit(bool(fails))
