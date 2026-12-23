"""checks.py <part> [arguments] : one hidden browser per call, about a minute each. Pictures go to the folder in OUT.

  layout <zh|en> [still]        every stop at the six sizes: nothing outside the window, no text on text, no sideways scroll, no errors
  film <zh|en> <WxH> [still]    pictures through the whole scroll, for looking at
  keys <zh|en> [still]          the Tab order from the first link to the last
  phone <zh|en>                 the handset, the refresh button, the board and its full-size view
  switch [0-3]                  the language link in every chapter, both directions, live and still; a number runs one of the four
  calm                          less motion, no script, and pictures that fail
  weight                        what is downloaded, and when the table stands
  fps [low]                     frame rate through the scroll; `low` uses the integrated chip
"""
import json
import os
import sys
import time

import page

SIZES = os.environ.get('SIZES', '1440x900 1280x720 1024x768 768x1024 390x844 360x640').split()

LAYOUT = """stop=>{
  const W=document.documentElement.clientWidth,H=innerHeight,live=document.documentElement.classList.contains('live'),bad=[];
  if(document.documentElement.scrollWidth>W)bad.push('page is '+(document.documentElement.scrollWidth-W)+' px too wide');
  const seen=e=>{for(let n=e;n&&n!==document.body;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<.05)return false}return true};
  const boxes=[];
  for(const e of document.querySelectorAll('.bar a,.lang,.say-big,.pitch p,.act,.pitch .btn,.pin h2,.pin h3,.say-text p,.order,.again,.page p,.page dl,.app-text p,.turns button,.turns a,.acc-side p,.tag,.refresh,.ph-text p,.handset,.centre p,.centre .btn,.pet p,.fnav a,.legal')){
    if(!seen(e)||(live&&e.closest('.page')&&!e.closest('.page.on')))continue;
    const r=document.createRange();r.selectNodeContents(e);let q=/^(BUTTON|DL)$/.test(e.tagName)||e.matches('.btn,.order,.tag,.handset')?e.getBoundingClientRect():r.getBoundingClientRect();
    if(!q.width||q.bottom<2||q.top>H-2)continue; const name=(e.className||e.tagName)+' "'+(e.innerText||'').trim().slice(0,18).replace(/\\n/g,' ')+'"';
    if(!e.matches('.handset')&&(q.left<-1||q.right>W+1))bad.push(name+' leaves the window: '+[q.left|0,q.right|0]);
    if(live&&e.closest('.pin')&&(q.top<-1||q.bottom>H+1)&&!e.matches('.handset')&&stop!=='foot')bad.push(name+' is cut above or below: '+[q.top|0,q.bottom|0,H]);
    if(e.matches('.btn,.tag,.refresh,.turns button,.act')&&e.scrollWidth>e.clientWidth+1)bad.push(name+' is '+(e.scrollWidth-e.clientWidth)+' px wider than its box');
    boxes.push([name,q,e]);
  }
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const [a,p,x]=boxes[i],[b,q,y]=boxes[j];if(x.contains(y)||y.contains(x)||(x.matches('.lang')&&y.closest('footer')))continue; /* the footer covers the switch */
    if(!live&&(x.closest('footer,.bar,.lang')||y.closest('footer,.bar,.lang'))&&x.closest('section')!==y.closest('section'))continue;
    const w=Math.min(p.right,q.right)-Math.max(p.left,q.left),h=Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top);if(w>3&&h>4)bad.push(a+' lies on '+b+' by '+[w|0,h|0])}
  return bad}"""


def report(name, bad):
    print(('ok   ' if not bad else 'FAIL ') + name, *bad, sep='\n       ' if bad else ' ', flush=True)


def layout(b, lang, mode=''):
    for size in SIZES:
        pg = page.open_page(b, lang, size, mode == 'still', dpr=1)
        found = []
        for stop in page.STOPS:
            page.jump(pg, stop, 260 if mode == 'still' else 900)
            found += [f'{stop}: {x}' for x in pg.evaluate(LAYOUT, stop)]
        report(f'{lang} {size} {mode or "live"}', found + pg.problems)
        pg.context.close()


def film(b, lang, size, mode=''):
    pg = page.open_page(b, lang, size, mode == 'still', dpr=1)
    n = 40
    for i in range(n):
        pg.evaluate("k=>scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*k,behavior:'instant'})", i / (n - 1))
        pg.wait_for_timeout(450)
        page.picture(pg, f'film-{i:02d}', 80)
    report(f'film {lang} {size} {mode}', pg.problems)


def keys(b, lang, mode=''):
    pg = page.open_page(b, lang, '1280x720', mode == 'still')
    seen, hidden = [], []
    for _ in range(80):
        pg.keyboard.press('Tab')
        pg.wait_for_timeout(180 if mode != 'still' else 40)
        look = """()=>{const e=document.activeElement;if(!e||e===document.body)return null;const s=e.closest('main>section'),q=e.getBoundingClientRect();
          return [(s?s.id:e.closest('footer')?'footer':e.closest('#hits')?'table':'top')+': '+(e.getAttribute('aria-label')||e.innerText||e.id).trim().replace(/\\n/g,' ').slice(0,26),q.bottom>0&&q.top<innerHeight&&q.right>0&&q.left<innerWidth]}"""
        r = pg.evaluate(look)
        if r and not r[1]:
            pg.wait_for_timeout(1200)  # the table may still be on its way
            r = pg.evaluate(look)
        if not r:
            break
        seen.append(r[0])
        if not r[1]:
            hidden.append(f'focus is outside the window: {r[0]}')
    print(*seen, sep='\n  ')
    report(f'keys {lang} {mode}', hidden + pg.problems)


def phone(b, lang):
    for size, mode in (('390x844', ''), ('1280x720', ''), ('390x844', 'still')):
        pg = page.open_page(b, lang, size, mode == 'still')
        bad = []

        def expect(what, ok):
            if not ok:
                bad.append(what)

        page.jump(pg, 'phone')
        before = pg.inner_text('.screen')
        pg.click('.ask button')
        pg.wait_for_timeout(700)
        after = pg.inner_text('.screen')
        expect('Approve changes nothing', before != after)
        for i in range(4):
            tab = pg.locator('.p-nav > *').nth(i)
            if tab.evaluate("e=>e.tagName==='BUTTON'&&!e.disabled"):
                tab.click()
                pg.wait_for_timeout(250)
                expect(f'tab {i} does not open', tab.get_attribute('aria-pressed') == 'true')
                page.picture(pg, f'phone-{lang}-{size.split("x")[0]}{mode}-{i}')
        page.jump(pg, 'accounts')
        limits = pg.inner_text('.acc-ui')
        pg.click('.refresh')
        pg.wait_for_timeout(1600)
        expect('Refresh changes nothing', limits != pg.inner_text('.acc-ui'))
        page.picture(pg, f'refresh-{lang}-{size.split("x")[0]}{mode}')
        page.jump(pg, 'app')
        label = pg.inner_text('#turn')
        pg.click('#turn')
        pg.wait_for_timeout(1500)
        expect('the board does not turn', pg.inner_text('#turn') != label and pg.locator('.side-b').is_visible())
        pg.click('#full')
        pg.wait_for_timeout(900)
        expect('no full-size view', pg.evaluate("()=>{const d=document.querySelector('dialog[open]'),i=d&&d.querySelector('img');return !!i&&i.naturalWidth>700}"))
        page.picture(pg, f'full-{lang}-{size.split("x")[0]}{mode}')
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(200)
        expect('Escape does not close it', not pg.evaluate("()=>!!document.querySelector('dialog[open]')"))
        report(f'phone {lang} {size} {mode or "live"}', bad + pg.problems)
        pg.context.close()


def switch(b, part=None):
    where = "()=>{const y=innerHeight/2;for(const e of [...document.querySelectorAll('.page'),...document.querySelectorAll('main>section')]){if(e.matches('.page')&&document.documentElement.classList.contains('live')){if(e.classList.contains('on')&&document.querySelector('#knights .pin').classList.contains('in'))return e.id;continue}const r=e.getBoundingClientRect();if(r.top<=y&&r.bottom>y&&e.id!=='knights')return e.id}}"
    runs = (('zh', '1280x720', ''), ('en', '390x844', ''), ('zh', '390x844', 'still'), ('en', '1280x720', 'still'))
    for lang, size, mode in runs if part is None else [runs[int(part)]]:
        bad = []
        pg = page.open_page(b, lang, size, mode == 'still', dpr=1)
        for stop in [s for s in page.STOPS if s not in ('team', 'foot')]:
            page.jump(pg, stop, 350)
            a = pg.evaluate(where)
            pg.click('a.lang')
            pg.wait_for_load_state('load')
            pg.wait_for_function("document.documentElement.classList.contains('ready')||!document.documentElement.classList.contains('live')")
            pg.wait_for_timeout(500)
            c = pg.evaluate(where)
            if a != c:
                bad.append(f'{stop}: from {a} to {c} at {pg.url.split("/Artoria/")[1]}')
        report(f'switch {lang} {size} {mode or "live"}', bad + pg.problems)
        pg.context.close()


def calm(b):
    for lang in ('zh', 'en'):
        url = b.site + ('en/' if lang == 'en' else '')
        c = b.new_context(viewport={'width': 1280, 'height': 720}, reduced_motion='reduce')
        pg = c.new_page()
        pg.goto(url)
        pg.wait_for_timeout(700)
        report(f'less motion {lang}', [] if pg.evaluate("()=>!document.documentElement.classList.contains('live')&&document.querySelector('.pet video').paused") else ['the table still runs'])
        c.close()
        for size in ('1280x720', '390x844'):
            w, h = map(int, size.split('x'))
            c = b.new_context(viewport={'width': w, 'height': h}, java_script_enabled=False)
            pg = c.new_page()
            pg.goto(url)
            for i in range(14):  # pictures below the first screen load as they come near
                pg.mouse.wheel(0, h)
                pg.wait_for_timeout(60)
            pg.wait_for_timeout(500)
            pg.screenshot(path=os.path.join(page.OUT, f'noscript-{lang}-{w}.jpg'), type='jpeg', quality=75, full_page=True)
            c.close()
        # two failures of every third picture: the page asks again
        c = b.new_context(viewport={'width': 1280, 'height': 720})
        pg = c.new_page()
        tries = {}

        def refuse(route):
            u = route.request.url.split('?')[0]
            tries[u] = tries.get(u, 0) + 1
            if hash(u) % 3 == 0 and tries[u] < 3:
                route.abort('connectionreset')
            else:
                route.continue_()

        pg.route('**/*.webp*', refuse)
        pg.goto(url)
        try:
            pg.wait_for_function("document.documentElement.classList.contains('ready')", timeout=20000)
            report(f'failing pictures {lang}: the table stands, {sum(v > 1 for v in tries.values())} pictures were asked for again', [])
        except Exception:
            report(f'failing pictures {lang}', [f'the table did not start; class {pg.evaluate("document.documentElement.className")!r}'])
        c.close()


def weight(b):
    for lang, size in (('zh', '1440x900'), ('en', '1440x900'), ('en', '390x844')):
        w, h = map(int, size.split('x'))
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if w < 800 else 1, is_mobile=w < 800, has_touch=w < 800)
        pg = c.new_page()
        got, t0 = [], time.time()
        pg.on('response', lambda r: got.append((int(r.headers.get('content-length', 0)), r.url.split('/Artoria/')[1])))
        pg.goto(b.site + ('en/' if lang == 'en' else ''))
        pg.wait_for_function("document.documentElement.classList.contains('ready')")
        t, n = time.time() - t0, sum(x[0] for x in got)
        pg.wait_for_timeout(5000)
        print(f'{lang} {size}: the table stands after {t:.1f} s and {n / 1e6:.2f} MB; {sum(x[0] for x in got) / 1e6:.2f} MB with everything. Largest:', [(x[1], x[0] // 1024) for x in sorted(got, reverse=True)[:6]])
        c.close()


def fps(b, _=''):
    for lang, size in (('en', '1440x900'), ('en', '390x844')):
        pg = page.open_page(b, lang, size)
        gpu = pg.evaluate("()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)}")
        r = pg.evaluate("""async()=>{const H=document.documentElement.scrollHeight-innerHeight,out=[],D=14000;let last=performance.now();const t0=last;
          await new Promise(d=>{const f=n=>{out.push(n-last);last=n;const k=(n-t0)/D;if(k>=1)return d();scrollTo({top:H*k,behavior:'instant'});requestAnimationFrame(f)};requestAnimationFrame(f)});
          out.shift();const s=[...out].sort((a,b)=>a-b),q=x=>+s[Math.floor(s.length*x)].toFixed(1);return {fps:+(1000*out.length/out.reduce((a,b)=>a+b)).toFixed(1),p95:q(.95),p99:q(.99),over25ms:out.filter(x=>x>25).length,frames:out.length}}""")
        print(gpu.split(',')[1].strip() if ',' in gpu else gpu, lang, size, json.dumps(r))
        pg.wait_for_timeout(5000)
        print('  drawn in 2 s at rest:', pg.evaluate("async()=>{let c=0;const o=__t.t3.render;__t.t3.render=function(){c++;return o.apply(this,arguments)};await new Promise(d=>setTimeout(d,2000));__t.t3.render=o;return c}"))
        pg.context.close()


if len(sys.argv) < 2 or sys.argv[1] not in ('layout', 'film', 'keys', 'phone', 'switch', 'calm', 'weight', 'fps'):
    sys.exit(__doc__)
with page.browser(low='low' in sys.argv) as b:
    globals()[sys.argv[1]](b, *sys.argv[2:])
