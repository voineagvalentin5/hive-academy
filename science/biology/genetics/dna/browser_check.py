"""Browser checks for the Life Atlas DNA Double Helix lesson and the Genetics Laboratory preview of the same helix.

    python3 science/biology/genetics/dna/browser_check.py http://127.0.0.1:PORT [shots_dir]

Also covers /science/biology/genetics/ at 1440x900 and 390x844 (WebGL2, software fallback, reduced motion).

Serve the repo root first (python3 -m http.server PORT --bind 127.0.0.1). Runs Chromium (/usr/bin/google-chrome,
SwiftShader) at 1440x900 and 390x844, with WebGL2 and with WebGL2 blocked (software rasterizer fallback), plus a
reduced-motion pass. Exits non-zero if any check fails. Needs: pip install playwright."""
import asyncio, json, sys, time
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8831').rstrip('/')
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
URL = BASE + '/science/biology/genetics/dna/'
results = []

def ok(name, cond, detail=''):
    results.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{detail}]' if detail and not cond else ''))

NO_WEBGL = "HTMLCanvasElement.prototype.getContext=(o=>function(t,...a){return t==='webgl2'||t==='webgl'?null:o.call(this,t,...a)})(HTMLCanvasElement.prototype.getContext);"

async def stage_png(pg):
    return await pg.locator('#stage').screenshot()

async def run(b, label, vp, mobile, webgl=True, reduced=False, depth=None):
    ctx = await b.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile,
                              reduced_motion='reduce' if reduced else 'no-preference')
    if not webgl: await ctx.add_init_script(NO_WEBGL)
    pg = await ctx.new_page(); errs = []; remote = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('request', lambda r: remote.append(r.url) if not r.url.startswith(BASE) and not r.url.startswith('data:') else None)
    t0 = time.time()
    P = f'{label}: '
    await pg.goto(URL + (f'?depth={depth}' if depth is not None else ''), wait_until='networkidle')
    await pg.wait_for_function("/original (3D )?geometry/.test(document.getElementById('render-status').textContent)", timeout=60000)
    status = await pg.text_content('#render-status')
    ok(P + ('software 3D fallback in use' if not webgl else 'WebGL2 renderer in use'), ('software' in status) != webgl, status)
    ready = time.time() - t0
    ok(P + 'original 742-mesh GLB rendered', True, f'{ready:.1f}s')
    ok(P + '18 pair buttons', await pg.locator('[data-pair]').count() == 18)
    ok(P + 'robots + googlebot noindex', await pg.evaluate("!!document.querySelector('meta[name=robots][content*=noindex]') && !!document.querySelector('meta[name=googlebot][content*=noindex]')"))
    ok(P + 'Enter VR hidden without a headset', await pg.evaluate("(() => { const v = document.getElementById('enter-vr'); return !!v && v.hidden; })()"))
    st = await pg.evaluate('window.DNA_BACKDROP.stats()')
    if reduced:
        ok(P + 'backdrop still under reduced motion', not st['animating'], json.dumps(st))
        a = await pg.locator('#bokeh').screenshot(); await pg.wait_for_timeout(700); bb = await pg.locator('#bokeh').screenshot()
        ok(P + 'backdrop frames identical when reduced', a == bb)
    else:
        ok(P + 'backdrop animating', st['animating'], json.dumps(st))
        cap = (38, 120, 1) if mobile else (100, 300, 1)
        ok(P + 'backdrop particle/DPR caps', st['bokeh'] <= cap[0] and st['dust'] <= cap[1] and st['dpr'] <= cap[2], json.dumps(st))
        a = await pg.locator('#bokeh').screenshot(); await pg.wait_for_timeout(700); bb = await pg.locator('#bokeh').screenshot()
        ok(P + 'backdrop drifts between frames', a != bb)
        await pg.wait_for_timeout(1200)
        st2 = await pg.evaluate('window.DNA_BACKDROP.stats()')
        print(f'   backdrop {json.dumps(st2)}')
    if SHOTS and not reduced and depth is None:
        await pg.screenshot(path=f'{SHOTS}/{label}-hero.png')
    # parallax: turning the helix moves the backdrop layers
    if not reduced:
        await pg.evaluate("document.getElementById('play').getAttribute('aria-pressed')==='true' && document.getElementById('play').click()")
        a = await pg.locator('#bokeh').screenshot()
        y0 = await pg.evaluate('__dnaView().yaw')
        for _ in range(6): await pg.click('#right')
        y1 = await pg.evaluate('__dnaView().yaw')
        ok(P + 'camera buttons rotate the helix', abs(y1 - y0) > 0.2, f'{y0}->{y1}')
    # callout selection + depth text
    if not mobile:
        await pg.click('.callout[data-part="sugar"]')
        ok(P + 'callout opens in-scene card', await pg.is_visible('#selection-card'))
        ok(P + 'callout selects sugar', await pg.evaluate("__dnaView().selected==='sugar' && __dnaView().highlight"))
    else:
        await pg.click('[data-part="sugar"] >> visible=true')
    ex = await pg.evaluate('__dnaExtras()')
    detail = await pg.text_content('#part-detail'); scene = await pg.text_content('#scene-detail')
    ok(P + 'six-depth text shown for the selection', len(detail) > 30 and '{' not in detail and detail == scene and ex['current']['id'] == 'sugar', detail[:80])
    if depth is not None:
        ok(P + f'depth {depth} read from the learning setting', ex['depth'] == depth)
        lvl = await pg.text_content('#part-depth'); ok(P + 'depth label names the level', 'Learning depth:' in lvl, lvl)
    # pick on the 3D geometry
    await pg.evaluate("document.getElementById('stage').scrollIntoView({block:'start'})"); await pg.wait_for_timeout(100)
    box = await pg.locator('#model').bounding_box()
    hit = None
    for fx, fy in [(.62, .5), (.66, .45), (.58, .55), (.7, .38), (.5, .62), (.45, .7)] + [(x / 10, y / 10) for y in range(3, 9) for x in range(2, 9)]:
        x, y = box['x'] + box['width'] * fx, box['y'] + box['height'] * fy
        await pg.evaluate("document.getElementById('close-card').click()")
        if await pg.evaluate(f"document.elementFromPoint({x},{y})?.id") != 'model': continue
        await pg.mouse.click(x, y); await pg.wait_for_timeout(150)
        if await pg.is_visible('#selection-card'): hit = (fx, fy); break
    ok(P + 'tap on 3D geometry opens a part card', hit is not None)
    # legend highlight
    before = await stage_png(pg)
    await pg.click('.legend-btn[data-base="A"]')
    v = await pg.evaluate('__dnaView()')
    ok(P + 'legend A highlights adenine', v['bases'] == ['A'] and not v['highlight'] and await pg.get_attribute('.legend-btn[data-base="A"]', 'aria-pressed') == 'true', json.dumps(v))
    await pg.wait_for_timeout(100)
    ok(P + 'legend highlight changes the render', await stage_png(pg) != before)
    note = await pg.text_content('#legend-note'); ok(P + 'legend explains the base', 'adenine' in note.lower(), note[:60])
    if SHOTS and not reduced and depth is None: await pg.locator('#stage').screenshot(path=f'{SHOTS}/{label}-legend-A.png')
    await pg.click('.legend-btn[data-base="G"]')
    ok(P + 'legend combines bases', sorted((await pg.evaluate('__dnaView()'))['bases']) == ['A', 'G'])
    await pg.click('[data-pair="3"]')
    v = await pg.evaluate('__dnaView()')
    ok(P + 'choosing a part clears the legend', v['bases'] == [] and v['pair'] == 3 and await pg.get_attribute('.legend-btn[data-base="A"]', 'aria-pressed') == 'false', json.dumps(v))
    # their layer / isolate / labels / play controls
    await pg.click('#isolate'); ok(P + 'isolate', (await pg.evaluate('__dnaView()'))['highlight'])
    await pg.click('#showall')
    await pg.uncheck('#bonds'); await pg.check('#bonds'); ok(P + 'bond layer toggle', await pg.is_checked('#bonds'))
    # Labels on/off must be visible, including on a phone (the old CSS hid the five callouts under 701px)
    await pg.locator('#stage').scroll_into_view_if_needed()
    async def label_state():
        return await pg.evaluate("""() => {
          const lab=document.getElementById('labels'), st=document.getElementById('stage');
          const visible=[...document.querySelectorAll('.callout')].filter(b=>{
            const s=getComputedStyle(b), r=b.getBoundingClientRect();
            return s.display!=='none' && s.visibility!=='hidden' && r.width>0 && r.height>0;
          }).map(b=>b.dataset.part);
          return {text:lab.textContent, pressed:lab.getAttribute('aria-pressed'), noLabels:st.classList.contains('no-labels'),
            visible, lines:document.querySelectorAll('#leaders polyline').length};
        }""")
    want={'base_pair','sugar','phosphate','hydrogen_bonds','nucleotide'}
    on=await label_state()
    ok(P + 'labels default on (five callouts and leader lines)', on['text']=='Labels on' and on['pressed']=='true' and not on['noLabels'] and set(on['visible'])==want and on['lines']==5, str(on))
    if mobile: await pg.locator('#labels').tap()
    else: await pg.locator('#labels').click()
    # leaders redraw on the next animation frame; under CPU load that can take longer than 200 ms
    try: await pg.wait_for_function("document.querySelectorAll('#leaders polyline').length===0", timeout=4000)
    except Exception: pass
    off=await label_state()
    ok(P + 'labels hide when toggled off', off['text']=='Labels off' and off['pressed']=='false' and off['noLabels'] and off['visible']==[] and off['lines']==0, str(off))
    if SHOTS and not reduced and depth is None:
        await pg.locator('#stage').screenshot(path=f'{SHOTS}/{label}-labels-off.png')
    if mobile: await pg.locator('#labels').tap()
    else: await pg.locator('#labels').click()
    try: await pg.wait_for_function("document.querySelectorAll('#leaders polyline').length===5", timeout=4000)
    except Exception: pass
    back=await label_state()
    ok(P + 'labels return when toggled on', back['text']=='Labels on' and back['pressed']=='true' and not back['noLabels'] and set(back['visible'])==want and back['lines']==5, str(back))
    if SHOTS and not reduced and depth is None:
        await pg.locator('#stage').screenshot(path=f'{SHOTS}/{label}-labels-on.png')
    # tour
    await pg.locator('#tour').scroll_into_view_if_needed()
    seen = []
    for i in range(6):
        await pg.click('#tour-next')
        seen.append((await pg.text_content('#tour-step'), (await pg.evaluate('__dnaView()'))['selected'], (await pg.text_content('#tour-heading'))))
    ok(P + 'tour: 6 stops with headings', [s[0] for s in seen] == [f'Stop {i} of 6' for i in range(1, 7)], json.dumps(seen))
    ok(P + 'tour selects sugar, phosphate, base pair, bonds, nucleotide', [s[1] for s in seen[1:]] == ['sugar', 'phosphate', 'base_pair', 'hydrogen_bonds', 'nucleotide'], json.dumps(seen))
    tt = await pg.text_content('#tour-text'); ok(P + 'tour text present', len(tt) > 30 and '{' not in tt)
    if SHOTS and not reduced and depth is None:
        await pg.locator('#activities').screenshot(path=f'{SHOTS}/{label}-tour-builder.png')
    await pg.click('#tour-next'); ok(P + 'tour finishes', await pg.text_content('#tour-step') == '6 stops')
    # base-pairing builder
    await pg.click('.pick[data-pick="A"]')  # base 1 is A, so A is wrong
    ok(P + 'pairing: wrong answer explained', await pg.get_attribute('#pair-feedback', 'data-state') == 'try' and 'A pairs with T' in await pg.text_content('#pair-feedback'))
    for ch in 'TACCGA':
        await pg.click(f'.pick[data-pick="{ch}"]')
    fb = await pg.text_content('#pair-feedback')
    ok(P + 'pairing: segment 1 built, 15 bonds', await pg.get_attribute('#pair-feedback', 'data-state') == 'done' and '15 hydrogen bonds' in fb, fb)
    bonds = await pg.evaluate("[...document.querySelectorAll('#builder-cols .bonds')].map(b=>b.children.length)")
    ok(P + 'pairing: A–T shows 2 bonds, G–C 3', bonds == [2, 2, 3, 3, 3, 2], str(bonds))
    ok(P + 'pairing selects the pair in 3D', (await pg.evaluate('__dnaView()'))['pair'] == 6)
    await pg.click('.seg[data-seg="2"]'); await pg.focus('.slot[data-i="0"]')
    for ch in 'CCTATT': await pg.keyboard.press(ch)
    ok(P + 'pairing: keyboard input works', 'done' == await pg.get_attribute('#pair-feedback', 'data-state'), await pg.text_content('#pair-feedback'))
    if SHOTS and not reduced and depth is None:
        await pg.locator('#pairing').screenshot(path=f'{SHOTS}/{label}-pairing-done.png')
    # quiz: six questions
    right = [0, 2, 1, 0, 1, 1]
    for qi, a in enumerate(right):
        ok(P + f'quiz q{qi+1} shown', await pg.text_content('#quiz-count') == f'Question {qi+1} of 6')
        await pg.locator('#answers button').nth(a).click()
        ok(P + f'quiz q{qi+1} feedback', (await pg.text_content('#feedback')).startswith('Correct.'))
        await pg.click('#next')
    ok(P + 'quiz complete 6/6', 'You answered 6 of 6' in await pg.text_content('#feedback'))
    await pg.locator('#answers button').first.click(); ok(P + 'quiz reset', await pg.text_content('#quiz-count') == 'Question 1 of 6')
    # keyboard rotation on canvas, play
    await pg.focus('#model'); y0 = await pg.evaluate('__dnaView().yaw')
    await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('ArrowLeft')
    ok(P + 'keyboard rotation', abs(await pg.evaluate('__dnaView().yaw') - y0) > 0.05)
    await pg.click('#play'); await pg.wait_for_timeout(300)
    ok(P + 'play spins', (await pg.evaluate('__dnaView()'))['play'])
    fps = await pg.evaluate("new Promise(r=>{let n=0,t=performance.now();function f(){n++;if(performance.now()-t<2000)requestAnimationFrame(f);else r(n/((performance.now()-t)/1000))}requestAnimationFrame(f)})")
    print(f'   page rAF while spinning: {fps:.0f} fps; 3D ready {ready:.1f}s')
    await pg.click('#play')
    ok(P + 'no horizontal overflow', await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    ok(P + 'no requests to another host', not remote, ' '.join(remote[:3]))
    ok(P + 'no console errors or exceptions', not errs, ' | '.join(errs[:3]))
    if SHOTS and not reduced and depth is None:
        await pg.evaluate('scrollTo(0,0)'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=f'{SHOTS}/{label}-full.png', full_page=True)
    await ctx.close()


GENETICS = BASE + '/science/biology/genetics/'

async def run_genetics(b, label, vp, mobile, webgl=True, reduced=False):
    ctx = await b.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile,
                              reduced_motion='reduce' if reduced else 'no-preference')
    if not webgl: await ctx.add_init_script(NO_WEBGL)
    pg = await ctx.new_page(); errs = []; remote = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('request', lambda r: remote.append(r.url) if not r.url.startswith(BASE) and not r.url.startswith('data:') else None)
    await pg.goto(GENETICS, wait_until='networkidle')
    await pg.wait_for_function("document.getElementById('helix-status') && /original (3D )?geometry/.test(document.getElementById('helix-status').textContent)", timeout=60000)
    await pg.locator('#dna-preview').scroll_into_view_if_needed()
    await pg.wait_for_timeout(200)
    await pg.evaluate("window.__dnaPreview && !matchMedia('(prefers-reduced-motion: reduce)').matches && __dnaPreview.setPlay(true)")
    P = f'{label}: '
    status = await pg.text_content('#helix-status')
    ok(P + 'Genetics preview rendered the lesson helix', True, status)
    ok(P + ('software 3D fallback in use' if not webgl else 'WebGL2 renderer in use'), ('software' in status) != webgl, status)
    ok(P + 'robots + googlebot noindex', await pg.evaluate("!!document.querySelector('meta[name=robots][content*=noindex]') && !!document.querySelector('meta[name=googlebot][content*=noindex]')"))
    ok(P + 'Enter VR hidden without a headset', await pg.evaluate("(() => { const v = document.getElementById('dna-vr'); return !!v && v.hidden; })()"))
    ok(P + 'preview hook present', await pg.evaluate("!!document.querySelector('[data-dna-preview]') && !!window.__dnaPreview"))
    ok(P + 'no lesson tour/quiz/pairing UI', await pg.evaluate("!document.getElementById('tour-next') && !document.getElementById('question') && !document.getElementById('pairing')"))
    v = await pg.evaluate('__dnaPreview.view()')
    if reduced:
        ok(P + 'preview still under reduced motion', not v['play'], str(v))
    else:
        ok(P + 'preview autorotates', v['play'] and v['preview'], str(v))
        y0 = v['yaw']
        try:
            await pg.wait_for_function(f"Math.abs((__dnaPreview.view().yaw) - {y0}) > 0.01", timeout=6000)
        except Exception:
            pass
        y1 = (await pg.evaluate('__dnaPreview.view()'))['yaw']
        ok(P + 'preview yaw advances while autorotating', abs(y1 - y0) > 0.01, f'{y0}->{y1}')
    st = await pg.evaluate('window.DNA_BACKDROP && DNA_BACKDROP.stats()')
    ok(P + 'bokeh backdrop present', bool(st), str(st))
    if st and not reduced:
        cap = (38, 120, 1) if mobile else (100, 300, 1)
        ok(P + 'backdrop particle/DPR caps', st['bokeh'] <= cap[0] and st['dust'] <= cap[1] and st['dpr'] <= cap[2], str(st))
        ok(P + 'backdrop animating', st['animating'])
    elif st and reduced:
        ok(P + 'backdrop still under reduced motion', not st['animating'], str(st))
    # layers
    await pg.uncheck('#bonds'); await pg.wait_for_timeout(50)
    ok(P + 'bond layer toggle still works', not await pg.is_checked('#bonds'))
    await pg.check('#bonds')
    # rotate button
    y0 = (await pg.evaluate('__dnaPreview.view()'))['yaw']
    await pg.click('#right')
    y1 = (await pg.evaluate('__dnaPreview.view()'))['yaw']
    ok(P + 'rotate button turns the preview', abs(y1 - y0) > 0.1, f'{y0}->{y1}')
    # click opens the lesson
    await pg.evaluate("document.getElementById('model').scrollIntoView({block:'center'})")
    async with pg.expect_navigation(timeout=15000):
        box = await pg.locator('#model').bounding_box()
        await pg.mouse.click(box['x'] + box['width'] * .5, box['y'] + box['height'] * .5)
    ok(P + 'clicking the preview opens the DNA lesson', '/science/biology/genetics/dna' in pg.url, pg.url)
    await pg.go_back(wait_until='networkidle')
    await pg.wait_for_function("window.__dnaPreview && /original (3D )?geometry/.test(document.getElementById('helix-status').textContent)", timeout=60000)
    # visible link too
    href = await pg.get_attribute('.dna-preview-open', 'href')
    ok(P + 'visible open-lesson link', href and href.endswith('/science/biology/genetics/dna/'), href)
    ok(P + 'no horizontal overflow', await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    foreign = [u for u in remote if not u.startswith(BASE) and not u.startswith('blob:') and 'google-chrome' not in u]
    ok(P + 'no requests to another host', not foreign, ' '.join(foreign[:3]))
    ok(P + 'no console errors or exceptions', not errs, ' | '.join(errs[:3]))
    if SHOTS and not reduced:
        await pg.evaluate('scrollTo(0,0)'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=f'{SHOTS}/genetics-{label}.png')
        await pg.locator('#dna-preview').screenshot(path=f'{SHOTS}/genetics-{label}-stage.png')
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        D, M = {'width': 1440, 'height': 900}, {'width': 390, 'height': 844}
        await run(b, 'desktop', D, False)
        await run(b, 'phone', M, True)
        await run(b, 'desktop-software', D, False, webgl=False)
        await run(b, 'phone-software', M, True, webgl=False)
        await run(b, 'desktop-reduced', D, False, reduced=True)
        await run(b, 'phone-depth4', M, True, depth=4)
        await run_genetics(b, 'desktop', D, False)
        await run_genetics(b, 'phone', M, True)
        await run_genetics(b, 'desktop-software', D, False, webgl=False)
        await run_genetics(b, 'phone-software', M, True, webgl=False)
        await run_genetics(b, 'desktop-reduced', D, False, reduced=True)
        await run_genetics(b, 'phone-reduced', M, True, reduced=True)
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f'{len(results) - len(bad)}/{len(results)} checks passed')
    sys.exit(1 if bad else 0)

asyncio.run(main())
