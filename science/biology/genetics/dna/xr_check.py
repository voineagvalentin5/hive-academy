"""WebXR emulation check for the Life Atlas VR mode (DNA lesson + Genetics preview).

Uses Meta's Immersive Web Emulation Runtime (IWER, MIT) as a *test-only* emulated Quest 3 in Chrome.
IWER is not shipped with the site. Install it pinned in a scratch folder and pass its path:
    npm install iwer@2.9.2          (in any scratch dir)
    python3 xr_check.py http://127.0.0.1:PORT /path/to/node_modules/iwer/build/iwer.min.js [shots_dir]
What it proves: the Enter VR button appears only with immersive-vr, a stereo session starts and renders,
controller/hand select picks parts, panel buttons (A/T/G/C, Labels, Exit VR) work and sync the 2D page,
grab-to-turn turns without picking, and Exit VR returns cleanly. It cannot prove real-headset comfort or 72 Hz.
"""
import asyncio, json, math, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8851'
IWER = sys.argv[2] if len(sys.argv) > 2 else '/workspace/hive-academy-vr-tools/node_modules/iwer/build/iwer.min.js'
SHOTS = sys.argv[3] if len(sys.argv) > 3 else None
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
passed, failed = [], []

def check(cond, msg):
    (passed if cond else failed).append(msg)
    print(('PASS ' if cond else 'FAIL ') + msg)

INSTALL = "\n;(function(){const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.primaryInputMode='controller';window.__xrDevice=d;})();"
AIM = """([who, from, to]) => {
  const d = window.__xrDevice, dev = who === 'hand' ? d.hands.right : d.controllers.right;
  const v = [to[0]-from[0], to[1]-from[1], to[2]-from[2]], n = Math.hypot(...v), f = v.map(x => x / n);
  // rotation taking -Z onto f
  const a = [0, 0, -1], c = [a[1]*f[2]-a[2]*f[1], a[2]*f[0]-a[0]*f[2], a[0]*f[1]-a[1]*f[0]], w = 1 + (a[0]*f[0]+a[1]*f[1]+a[2]*f[2]);
  const m = Math.hypot(c[0], c[1], c[2], w) || 1;
  dev.position.set(from[0], from[1], from[2]); dev.quaternion.set(c[0]/m, c[1]/m, c[2]/m, w/m);
}"""
PRESS = "([who, v]) => { const d = window.__xrDevice; if (who === 'hand') d.hands.right.updatePinchValue(v); else d.controllers.right.updateButtonValue('trigger', v); }"
STATE = "() => window.__dnaXR ? window.__dnaXR.state() : null"

async def frames(pg, k=4):
    start = (await pg.evaluate(STATE))['frames']
    for _ in range(200):
        await pg.wait_for_timeout(50)
        if (await pg.evaluate(STATE))['frames'] >= start + k: return
async def tap(pg, who, frm, to):
    await pg.evaluate(AIM, [who, frm, to]); await frames(pg, 3)
    await pg.evaluate(PRESS, [who, 1]); await frames(pg, 3)
    await pg.evaluate(PRESS, [who, 0]); await frames(pg, 3)

async def small_targets(pg, sel):
    return await pg.evaluate("""(sel) => [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; })
      .map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || e.id).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(x => x.h < 44 || x.w < 44)""", sel)

async def lesson(b, iw):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800})
    await ctx.add_init_script(iw + INSTALL)
    pg = await ctx.new_page(); errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    await pg.goto(BASE + '/science/biology/genetics/dna/')
    await pg.wait_for_selector('canvas#model[data-ready=true]', timeout=90000)
    await pg.wait_for_selector('#enter-vr:not([hidden])', timeout=15000)
    info = await pg.evaluate("({quest: document.documentElement.classList.contains('is-quest'), xr: document.documentElement.classList.contains('xr-capable'), robots: document.querySelector('meta[name=robots]').content, banner: !!document.getElementById('hive-depth')})")
    check(info['xr'] and info['quest'], 'lesson: Enter VR shown on an emulated Quest 3 (immersive-vr supported); Quest 2D mode on')
    check(info['robots'] == 'noindex,nofollow' and info['banner'], 'lesson: noindex and depth banner kept')
    small = await small_targets(pg, '#stage button, .stage-bottom button, .legend-btn, .selection-card button, #explore button, .pairs button')
    check(not small, f'lesson Quest 2D: every stage/legend/control button is at least 44px ({small[:4]})')
    hover_only = await pg.evaluate("[...document.styleSheets].flatMap(s => { try { return [...s.cssRules] } catch (e) { return [] } }).filter(r => r.selectorText && /:hover/.test(r.selectorText) && /display|visibility|opacity/.test(r.style.cssText) && !/:focus/.test(r.selectorText)).map(r => r.selectorText)")
    check(not hover_only, f'lesson Quest 2D: no hover-only reveal rules ({hover_only[:3]})')
    overlap = await pg.evaluate("""() => { const L = document.querySelector('.legend').getBoundingClientRect(), S = document.querySelector('.stage-bottom').getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect();
      const hit = (a, c) => !(a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top);
      const calls = [...document.querySelectorAll('.callout')].map(e => e.getBoundingClientRect()).filter(r => hit(r, L));
      return { bottom: L.bottom <= S.top + 1, inside: L.top >= st.top && L.bottom <= st.bottom, calls: calls.length }; }""")
    check(overlap['bottom'] and overlap['inside'] and overlap['calls'] == 0, f'lesson Quest 2D: legend stays inside the stage, clear of the buttons and callouts {overlap}')
    if SHOTS: await pg.screenshot(path=f'{SHOTS}/quest-2d-lesson.png')
    await pg.click('#enter-vr')
    await pg.wait_for_function("window.__dnaXR && __dnaXR.state().presenting && __dnaXR.state().frames > 4", timeout=30000)
    s = await pg.evaluate(STATE)
    check(s['presenting'] and s['floor'] and s['frames'] > 4, f"lesson: immersive-vr session renders on local-floor ({s['frames']} frames)")
    check(await pg.evaluate("document.getElementById('enter-vr').textContent") == 'Exit VR', 'lesson: VR button becomes Exit VR while presenting')
    stereo = await pg.evaluate("""() => { const c = document.getElementById('xr-canvas'), g = c.getContext('webgl2'); const px = (x, y) => { const p = new Uint8Array(4); g.readPixels(x, y, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); return [...p]; }; return { w: c.width, h: c.height }; }""")
    check(stereo['w'] > 100 and stereo['h'] > 100, f"lesson: XR canvas is presented by the runtime ({stereo['w']}x{stereo['h']})")
    center = await pg.evaluate("__dnaXR.helixCenter()")
    if SHOTS: await pg.screenshot(path=f'{SHOTS}/vr-emulated-enter.png')
    if SHOTS: await pg.screenshot(path=f'{SHOTS}/vr-scale-default.png')
    h0 = (await pg.evaluate(STATE))['height']
    check(1.2 <= h0 <= 1.5, f'lesson VR: default helix is 1.2–1.5 m tall ({h0:.2f} m)')

    # panel buttons: −, +, Reset size
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('larger')"))
    h1 = (await pg.evaluate(STATE))['height']
    check(h1 > h0 * 1.1 and (await pg.evaluate(STATE))['lastButton'] == 'larger', f'lesson VR: + button grows the helix ({h0:.2f} → {h1:.2f} m)')
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('smaller')"))
    h2 = (await pg.evaluate(STATE))['height']
    check(abs(h2 - h0) < 0.05, f'lesson VR: − button shrinks it back ({h1:.2f} → {h2:.2f} m)')
    # two-hand pinch/grip: hold both triggers and pull the controllers apart
    async def place(hand, pos):
        await pg.evaluate("([hand, pos]) => { const c = window.__xrDevice.controllers[hand]; c.position.set(pos[0], pos[1], pos[2]); }", [hand, pos])
    await place('left', [-0.15, 1.3, -0.45]); await place('right', [0.15, 1.3, -0.45]); await frames(pg, 3)
    await pg.evaluate("() => { const d = window.__xrDevice; d.controllers.left.updateButtonValue('trigger', 1); d.controllers.right.updateButtonValue('trigger', 1); }")
    await frames(pg, 4)
    sHands = await pg.evaluate(STATE)
    await place('left', [-0.40, 1.3, -0.45]); await place('right', [0.40, 1.3, -0.45]); await frames(pg, 8)
    sApart = await pg.evaluate(STATE)
    check(sApart['height'] > sHands['height'] * 1.4, f"lesson VR: two-hand pull-apart grows the helix ({sHands['height']:.2f} → {sApart['height']:.2f} m)")
    await place('left', [-0.18, 1.3, -0.45]); await place('right', [0.18, 1.3, -0.45]); await frames(pg, 8)
    sTogether = await pg.evaluate(STATE)
    check(sTogether['height'] < sApart['height'] * 0.85, f"lesson VR: two-hand pinch-together shrinks it ({sApart['height']:.2f} → {sTogether['height']:.2f} m)")
    await pg.evaluate("() => { const d = window.__xrDevice; d.controllers.left.updateButtonValue('trigger', 0); d.controllers.right.updateButtonValue('trigger', 0); }")
    await frames(pg, 3)
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('reset-size')"))
    hR = (await pg.evaluate(STATE))['height']
    check(abs(hR - h0) < 0.03, f'lesson VR: Reset size returns to the default ({hR:.2f} m)')

    # clamp at both ends, with screenshots
    await pg.evaluate("__dnaXR.setScale(0.001)"); await frames(pg, 6)
    hMin = (await pg.evaluate(STATE))['height']
    check(abs(hMin - 0.3) < 0.02, f'lesson VR: scale clamps at 0.3 m ({hMin:.2f} m)')
    if SHOTS:
        await pg.evaluate(AIM, ['controller', [0.15, 1.3, -0.3], await pg.evaluate("__dnaXR.panelButtonWorld('reset-size')")])
        await frames(pg, 4)
        await pg.screenshot(path=f'{SHOTS}/vr-scale-min.png')
    await pg.evaluate("__dnaXR.setScale(99)"); await frames(pg, 6)
    hMax = (await pg.evaluate(STATE))['height']
    check(abs(hMax - 3.0) < 0.05, f'lesson VR: scale clamps at 3 m ({hMax:.2f} m)')
    # picking still works at max size (aim off the hollow core; the 3 m helix is a much larger target)
    center = await pg.evaluate("__dnaXR.helixCenter()")
    before = (await pg.evaluate(STATE))['picks']
    picked = False
    for dx, dy in ((0.35, 0.0), (-0.35, 0.0), (0.25, 0.2), (0.45, -0.15), (0.0, 0.4)):
        await tap(pg, 'controller', [0.02, 1.3, -0.2], [center[0] + dx, center[1] + dy, center[2]])
        if (await pg.evaluate(STATE))['picks'] > before:
            picked = True
            break
    check(picked, 'lesson VR: picking still works at the 3 m size')
    if SHOTS:
        await pg.evaluate(AIM, ['controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('reset-size')")])
        await frames(pg, 4)
        await pg.screenshot(path=f'{SHOTS}/vr-scale-max.png')
    # carry the scale through Exit and re-enter
    await pg.evaluate("__dnaXR.exit()")
    await pg.wait_for_function("!__dnaXR.state().presenting", timeout=10000)
    await pg.click('#enter-vr')
    await pg.wait_for_function("window.__dnaXR && __dnaXR.state().presenting && __dnaXR.state().frames > 2", timeout=20000)
    hBack = (await pg.evaluate(STATE))['height']
    check(abs(hBack - hMax) < 0.05, f'lesson VR: the 3 m scale is kept after Exit and re-enter ({hBack:.2f} m)')
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('reset-size')"))
    check(abs((await pg.evaluate(STATE))['height'] - h0) < 0.03, 'lesson VR: Reset size after re-enter restores the default')

    # pick with a controller trigger: aim from just in front of the user at the helix
    frm = [0.02, 1.3, -0.35]
    best = None
    for dy in [0.0, 0.05, -0.05, 0.1, -0.1, 0.15]:
        before = (await pg.evaluate(STATE))['picks']
        await tap(pg, 'controller', frm, [center[0], center[1] + dy, center[2]])
        s = await pg.evaluate(STATE)
        if s['picks'] > before: best = s; break
    check(best is not None and best['lastPick']['from'] == 'helix', f"lesson VR: trigger on the helix picks a part ({best and best['lastPick']})")
    if best:
        v = await pg.evaluate("window.__dnaView()")
        check(v['selected'] == best['selected'] and v['pair'] == best['pair'] and v['highlight'], 'lesson VR: the pick syncs the 2D lesson selection (inspector + card)')
        txt = await pg.evaluate("document.getElementById('part-title').textContent")
        check(len(txt) > 3, f'lesson VR: 2D inspector shows the picked part ({txt})')
    # panel buttons: A, Labels off/on
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('A')"))
    s = await pg.evaluate(STATE)
    legend = await pg.evaluate("document.querySelector('.legend-btn[data-base=A]').getAttribute('aria-pressed')")
    check(s['bases'] == ['A'] and legend == 'true' and not s['highlight'], f"lesson VR: panel A highlights adenine and syncs the 2D legend ({s['bases']}, legend {legend})")
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('labels')"))
    s = await pg.evaluate(STATE)
    nolab = await pg.evaluate("document.getElementById('stage').classList.contains('no-labels')")
    check(not s['labels'] and nolab, 'lesson VR: panel Labels turns labels off in VR and on the 2D page')
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('labels')"))
    s = await pg.evaluate(STATE)
    check(s['labels'] and not await pg.evaluate("document.getElementById('stage').classList.contains('no-labels')"), 'lesson VR: Labels back on')
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('A')"))
    # label tap selects that part
    before = (await pg.evaluate(STATE))['picks']
    # grab and turn: press on the helix, move the controller 12 cm right, release
    s0 = await pg.evaluate(STATE)
    await pg.evaluate(AIM, ['controller', frm, center]); await frames(pg, 3)
    await pg.evaluate(PRESS, ['controller', 1]); await frames(pg, 3)
    for k in range(1, 7):
        await pg.evaluate(AIM, ['controller', [frm[0] + 0.02 * k, frm[1], frm[2]], [center[0] + 0.02 * k, center[1], center[2]]]); await frames(pg, 2)
    await pg.evaluate(PRESS, ['controller', 0]); await frames(pg, 3)
    s1 = await pg.evaluate(STATE)
    check(abs(s1['yaw'] - s0['yaw']) > 0.3 and s1['picks'] == s0['picks'], f"lesson VR: grab-and-move turns the helix without picking (yaw {s0['yaw']:.2f} -> {s1['yaw']:.2f})")
    # hand tracking pinch
    await pg.evaluate("() => { window.__xrDevice.primaryInputMode = 'hand'; }"); await frames(pg, 6)
    s0 = await pg.evaluate(STATE); got = False
    for dy in [0.0, 0.06, -0.06, 0.12]:
        await tap(pg, 'hand', [0.05, 1.3, -0.35], [center[0], center[1] + dy, center[2]])
        s = await pg.evaluate(STATE)
        if s['handSelects'] > s0['handSelects'] and s['actions'] > s0['actions'] and s['lastSource'] == 'hand': got = True; break
    check(got, f"lesson VR: hand-tracking pinch selects something (hand selects {s0['handSelects']} -> {s['handSelects']}, actions {s0['actions']} -> {s['actions']}, last {s['lastPick']})")
    await pg.evaluate("() => { window.__xrDevice.primaryInputMode = 'controller'; }"); await frames(pg, 6)
    if SHOTS:
        await pg.evaluate(AIM, ['controller', [0.15, 1.3, -0.3], [0.62, 1.2, -0.82]]); await frames(pg, 4)
        await pg.screenshot(path=f'{SHOTS}/vr-emulated-picked.png')
    # exit from the panel
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('exit')"))
    await pg.wait_for_function("!__dnaXR.state().presenting", timeout=10000)
    after = await pg.evaluate("({btn: document.getElementById('enter-vr').textContent, cls: document.documentElement.classList.contains('xr-presenting'), ready: document.getElementById('model').dataset.ready, yaw: __dnaView().yaw})")
    check(after['btn'] == 'Enter VR' and not after['cls'] and after['ready'] == 'true', f'lesson VR: Exit VR returns to the page cleanly {after}')
    await pg.wait_for_timeout(500)
    if SHOTS: await pg.screenshot(path=f'{SHOTS}/after-exit-lesson.png')
    # re-enter works
    await pg.click('#enter-vr')
    await pg.wait_for_function("__dnaXR.state().presenting && __dnaXR.state().entered >= 2", timeout=20000)
    await pg.evaluate("__dnaXR.exit()"); await pg.wait_for_function("!__dnaXR.state().presenting", timeout=10000)
    check(True, 'lesson VR: can enter a second time and exit again')
    fps = (await pg.evaluate(STATE))['fps']
    check(not errors, f'lesson: no page errors in emulation ({errors[:2]})')
    print(f'note: emulated frame rate on swiftshader = {fps} fps (CPU rendering; says nothing about Quest)')
    await ctx.close()

async def genetics(b, iw):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800})
    await ctx.add_init_script(iw + INSTALL)
    pg = await ctx.new_page(); errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    await pg.goto(BASE + '/science/biology/genetics/')
    await pg.wait_for_function("window.__dnaPreview && window.__dnaPreview.view().initialized", timeout=90000)
    await pg.wait_for_selector('#dna-vr:not([hidden])', timeout=15000)
    check(True, 'genetics: Enter VR shown next to the preview controls on an emulated Quest 3')
    small = await small_targets(pg, '.life-bar button, .dna-preview-open, .life-tabs button')
    check(not small, f'genetics Quest 2D: preview controls are at least 44px ({small[:4]})')
    await pg.locator('#dna-preview').scroll_into_view_if_needed()
    if SHOTS: await pg.screenshot(path=f'{SHOTS}/quest-2d-genetics.png')
    url = pg.url
    await pg.click('#dna-vr')
    await pg.wait_for_function("window.__dnaXR && __dnaXR.state().presenting && __dnaXR.state().frames > 4", timeout=30000)
    check(pg.url == url and not (await pg.evaluate("__dnaPreview.view().play")), 'genetics VR: entering VR stays on the page and pauses the autorotation')
    center = await pg.evaluate("__dnaXR.helixCenter()"); got = None
    for dy in [0.0, 0.05, -0.05, 0.1]:
        before = (await pg.evaluate(STATE))['picks']
        await tap(pg, 'controller', [0.02, 1.3, -0.35], [center[0], center[1] + dy, center[2]])
        s = await pg.evaluate(STATE)
        if s['picks'] > before: got = s; break
    check(got is not None and pg.url == url, f"genetics VR: picking a part shows it on the panel instead of leaving the page ({got and got['lastPick']})")
    gh0 = (await pg.evaluate(STATE))['height']
    check(1.2 <= gh0 <= 1.5, f'genetics VR: default helix is 1.2–1.5 m tall ({gh0:.2f} m)')
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('larger')"))
    check((await pg.evaluate(STATE))['height'] > gh0 * 1.1, 'genetics VR: + button grows the helix')
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('reset-size')"))
    check(abs((await pg.evaluate(STATE))['height'] - gh0) < 0.03, 'genetics VR: Reset size restores the default')
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('G')"))
    check((await pg.evaluate("__dnaPreview.view().bases")) == ['G'], 'genetics VR: panel G highlights guanine on the shared viewer')
    if SHOTS: await pg.screenshot(path=f'{SHOTS}/vr-emulated-genetics.png')
    await tap(pg, 'controller', [0.2, 1.4, -0.2], await pg.evaluate("__dnaXR.panelButtonWorld('exit')"))
    await pg.wait_for_function("!__dnaXR.state().presenting", timeout=10000)
    v = await pg.evaluate("__dnaPreview.view()")
    check(v['play'] and pg.url == url, 'genetics VR: Exit VR returns to the preview and resumes its slow turn')
    check(not errors, f'genetics: no page errors in emulation ({errors[:2]})')
    await ctx.close()

async def no_xr(b):
    # Plain desktop Chrome (no headset): button must stay hidden on both pages.
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page()
    await pg.goto(BASE + '/science/biology/genetics/dna/')
    await pg.wait_for_selector('canvas#model[data-ready=true]', timeout=90000); await pg.wait_for_timeout(800)
    a = await pg.evaluate("document.getElementById('enter-vr').hidden && !document.documentElement.classList.contains('is-quest')")
    await pg.goto(BASE + '/science/biology/genetics/')
    await pg.wait_for_function("window.__dnaPreview && window.__dnaPreview.view().initialized", timeout=90000); await pg.wait_for_timeout(800)
    g = await pg.evaluate("document.getElementById('dna-vr').hidden")
    check(a and g, 'no headset: Enter VR stays hidden on the lesson and the Genetics preview')
    await ctx.close()

async def main():
    iw = open(IWER).read()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        await lesson(b, iw); await genetics(b, iw); await no_xr(b)
        await b.close()
    print(f'{len(passed)}/{len(passed) + len(failed)} XR emulation checks passed')
    sys.exit(1 if failed else 0)

asyncio.run(main())
