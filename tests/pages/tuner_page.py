"""Every string on every guitar, and six realistic tuning sessions, played through the tuner page."""
import asyncio, base64, re, sys, time
from playwright.async_api import async_playwright
from common import PLUCK, RECORDING, SCENES, serve
t0=time.time(); fails=[]; server,URL=serve()
async def page(b,w=390,h=700):
    g=await b.new_page(viewport={'width':w,'height':h}); g.on('pageerror',lambda e:fails.append(f'script error {e}'))
    await g.goto(URL); return g
async def instrument(b,i,sem):
    async with sem:
        g=await page(b); await g.evaluate(PLUCK); await g.click('#mic'); await g.wait_for_timeout(200); await g.click('#auto')
        id=await g.evaluate('i=>{instrument.selectedIndex=i;instrument.dispatchEvent(new Event("change"));return instrument.value}',i)
        names=await g.evaluate("[...document.querySelectorAll('.peg text')].map(e=>e.textContent)")
        for n in names:
            semis={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[n[0]]+12*int(n[1])-57
            await g.evaluate('f=>pluck(f)',440*2**((semis-.09)/12)); await g.wait_for_timeout(900)
            r=await g.evaluate("note.textContent+'|'+hint.textContent+'|'+cents.textContent")
            if not re.match(n+r'\|Tighten a little ↑\|(8|9|10) cents flat',r): fails.append(f'{id} {n}: {r}')
            await g.wait_for_timeout(1300)
        await g.close()
async def session(b,i,n,sem):
    async with sem:
        g=await page(b); await g.evaluate(RECORDING,base64.b64encode((SCENES/f'session{i}.f32').read_bytes()).decode())
        await g.locator(f'.peg:has(text:text-is("{n}")) .label').click(); await g.click('#mic'); await g.wait_for_timeout(300)
        h=await g.evaluate("async()=>{play();const t=performance.now(),h=[];while(performance.now()-t<8800){if(h.at(-1)!==hint.textContent)h.push(hint.textContent);await new Promise(requestAnimationFrame)}return h}")
        if len(h)>6 or h[-1]!='In tune ✓': fails.append(f'jumpy session {n}: {h}')
        await g.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); sem=asyncio.Semaphore(4)
        await asyncio.gather(*[instrument(b,i,sem) for i in range(5)],*[session(b,i,n,sem) for i,n in enumerate(['A2','D3','G3','C4','E4','A4'])])
        await b.close()
asyncio.run(main())
print('\n'.join('FAIL '+f for f in fails) or 'pass tuner page: every string on every guitar, and six tuning sessions', f'({time.time()-t0:.0f} s)')
sys.exit(bool(fails))
