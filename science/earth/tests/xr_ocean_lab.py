"""Emulated Meta Quest 3 check of the VR ocean lab (iwer, MIT, test-only; injected by the test, never shipped).
Enter VR, then drive the lab console three ways: controller ray + trigger, hand poke (index fingertip) and hand ray +
pinch. Turns on the V11 conveyor, runs the meltwater preset, raises the wind, switches on the ETOPO seafloor, visits
the sea-surface station, dives to the abyssal plain and trench (V12 stations), returns to the globe and exits.
Usage: python3 science/earth/tests/xr_ocean_lab.py [BASE_URL] [OUT_DIR] [IWER_JS]"""
import asyncio, json, os, sys
from urllib.parse import urlparse
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8931/'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/workspace/earth-atlas-work/shots-v12/vr-lab'
IW = open(sys.argv[3] if len(sys.argv) > 3 else '/workspace/hive-academy-vr-tools/node_modules/iwer/build/iwer.min.js').read()
INIT = IW + "\n;(function(){const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});window.__xrDevice=d;})();"
AIM = """((side, id) => { const d = __xrDevice, lab = __earth.xr.lab, t = lab.buttonWorld(id); const src = d.primaryInputMode === 'hand' ? d.hands[side] : d.controllers[side];
  const ctl = __earth.xr.controllers.find(c => c.userData.source && c.userData.source.handedness === side); const p = new t.constructor(); (ctl || {getWorldPosition: v => v.set(src.position.x, src.position.y, src.position.z)}).getWorldPosition(p);
  const dir = t.clone().sub(p); const yaw = Math.atan2(-dir.x, -dir.z), pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2); src.quaternion.set(sp * cy, sy * cp, -sp * sy, cy * cp); return [t.x, t.y, t.z]; })"""
os.makedirs(OUT, exist_ok=True)
async def main():
    rep, errors, external, steps = {}, [], [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        c = await b.new_context(viewport={'width': 1280, 'height': 720}); await c.add_init_script(INIT); pg = await c.new_page()
        pg.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append('pageerror ' + str(e)))
        pg.on('request', lambda r: external.append(r.url) if urlparse(r.url).netloc not in ('', urlparse(BASE).netloc) and urlparse(r.url).scheme.startswith('http') else None)
        await pg.goto(BASE + 'science/earth/?test&time=2026-12-09T15:00:00Z&layers=imagery,atmosphere,stars'); await pg.wait_for_function('window.__earthReady === true', timeout=120000)
        await pg.wait_for_function("!document.getElementById('ea-vr').hidden", timeout=20000)
        await pg.click('#ea-vr'); await pg.wait_for_function('__earth.xr.lab && __earth.xr.lab.panel.visible', timeout=30000); await asyncio.sleep(1.5)
        lab = lambda: pg.evaluate('__earth.xr.lab.stats()')
        on = lambda i: pg.evaluate(f"(()=>{{const e=__earth.lm.get('{i}');return !!(e.enabled)}})()")
        await pg.screenshot(path=f'{OUT}/01_lab_console_beside_globe.png')
        async def trigger(id, side='right'):
            await pg.evaluate(f"{AIM}('{side}','{id}')"); await asyncio.sleep(0.4)
            n = (await lab())['presses']; await pg.evaluate(f"__xrDevice.controllers.{side}.updateButtonValue('trigger',1)"); await asyncio.sleep(0.3); await pg.evaluate(f"__xrDevice.controllers.{side}.updateButtonValue('trigger',0)"); await asyncio.sleep(0.6)
            s = await lab(); ok = s['presses'] == n + 1 and s['lastPress'] == id and s['lastHow'] == 'ray'; steps.append(('trigger', id, ok)); return ok
        # 1. controller ray + trigger
        await trigger('L:ocean-overturning'); await pg.wait_for_function("__earth.lm.get('ocean-overturning').enabled", timeout=30000); await asyncio.sleep(1)
        q_today = await pg.evaluate("__earth.lm.get('ocean-overturning').module.stats().q")
        await trigger('P:melt'); await asyncio.sleep(4)
        st = await pg.evaluate("__earth.lm.get('ocean-overturning').module.stats()"); rep['conveyor'] = {'q_today': round(q_today, 2), 'q_after_melt_4s': round(st['q'], 2), 'preset': st['preset'], 'fresh': st['fresh']}
        await trigger('fresh+'); rep['conveyor']['fresh_after_plus'] = await pg.evaluate("__earth.lm.get('ocean-overturning').module.stats().fresh")
        await trigger('L:ocean-waves'); await pg.wait_for_function("__earth.lm.get('ocean-waves').enabled", timeout=30000)
        w0 = await pg.evaluate("__earth.lm.get('ocean-waves').module.stats().wind"); await trigger('wind+'); await asyncio.sleep(0.5)
        rep['waves'] = {'wind_before': w0, 'wind_after': await pg.evaluate("__earth.lm.get('ocean-waves').module.stats().wind")}
        await pg.screenshot(path=f'{OUT}/02_conveyor_meltwater_waves_on_globe.png')
        # 2. hands: poke with the right index fingertip
        await pg.evaluate("__xrDevice.primaryInputMode='hand'"); await asyncio.sleep(1.0)
        rep['hands_tracked'] = await pg.evaluate("__earth.xr.lab.hands.map(s=>!!(s.h.joints&&s.h.joints['index-finger-tip']&&s.h.joints['index-finger-tip'].visible))")
        n0 = (await lab())['presses']
        for k in range(4):  # move the hand so the fingertip sits on the button, then push through the plane
            await pg.evaluate("""(()=>{const lab=__earth.xr.lab, t=lab.buttonWorld('L:ocean-seafloor'), j=lab.hands[1].h.joints['index-finger-tip']||lab.hands[0].h.joints['index-finger-tip'];
              const p=new t.constructor(); j.getWorldPosition(p); const n=new t.constructor(0,0,1).applyQuaternion(lab.panel.quaternion); const goal=t.clone().addScaledVector(n, 0.05); const h=__xrDevice.hands.right;
              h.position.set(h.position.x+goal.x-p.x, h.position.y+goal.y-p.y, h.position.z+goal.z-p.z);})()"""); await asyncio.sleep(0.35)
        await pg.evaluate("""(()=>{const lab=__earth.xr.lab, n=new (lab.panel.position.constructor)(0,0,1).applyQuaternion(lab.panel.quaternion), h=__xrDevice.hands.right; h.position.set(h.position.x-n.x*0.055,h.position.y-n.y*0.055,h.position.z-n.z*0.055);})()""")
        await asyncio.sleep(0.8); s = await lab(); poke_ok = s['presses'] > n0 and s['lastHow'] == 'poke' and s['lastPress'] == 'L:ocean-seafloor'; steps.append(('poke', 'L:ocean-seafloor', poke_ok))
        await pg.wait_for_function("__earth.lm.get('ocean-seafloor').enabled", timeout=30000); await asyncio.sleep(1)
        await pg.screenshot(path=f'{OUT}/03_hand_poke_seafloor.png')
        await pg.evaluate("(()=>{const h=__xrDevice.hands.right; h.position.set(h.position.x+0.0, h.position.y, h.position.z+0.25);})()"); await asyncio.sleep(0.5)
        # 3. hand ray + pinch on "Sea surface"
        await pg.evaluate(f"{AIM}('right','view-sea')"); await asyncio.sleep(0.5); n1 = (await lab())['presses']
        await pg.evaluate("__xrDevice.hands.right.updatePinchValue(1)"); await asyncio.sleep(0.4); await pg.evaluate("__xrDevice.hands.right.updatePinchValue(0)"); await asyncio.sleep(1.0)
        s = await lab(); pinch_ok = s['presses'] > n1 and s['lastPress'] == 'view-sea' and s['mode'] == 'station'; steps.append(('pinch', 'view-sea', pinch_ok))
        if not pinch_ok: await pg.evaluate("__earth.xr.lab.setStation(0)")  # keep going so the station views are still checked
        await asyncio.sleep(1.5); rep['sea_surface'] = await lab(); await pg.screenshot(path=f'{OUT}/04_sea_surface_station_waves_glint.png')
        # 4. back to controllers: dive to the abyssal plain and trench
        await pg.evaluate("__xrDevice.primaryInputMode='controller'"); await asyncio.sleep(1.0)
        for k in range(4): await trigger('dive')
        rep['abyss'] = await lab(); await pg.screenshot(path=f'{OUT}/05_abyssal_plain_4500m.png')
        await trigger('dive'); rep['trench'] = await lab(); await pg.screenshot(path=f'{OUT}/06_hadal_trench_8000m.png')
        await trigger('view-globe'); rep['back_to_globe'] = await lab(); await pg.screenshot(path=f'{OUT}/07_back_to_globe.png')
        rep['perf'] = await pg.evaluate('__earth.stats()')
        await pg.evaluate('__earth.xr.toggle()'); await asyncio.sleep(1.5); rep['exited'] = not await pg.evaluate('__earth.core.renderer.xr.isPresenting')
        rep['restored_scale'] = await pg.evaluate('__earth.core.earth.scale.x'); rep['console_hidden_after_exit'] = not await pg.evaluate('__earth.xr.lab.panel.visible')
        rep['steps'] = steps; rep['errors'] = errors; rep['external_requests'] = external
        rep['pass'] = bool(all(x[2] for x in steps) and rep['conveyor']['q_after_melt_4s'] < rep['conveyor']['q_today'] and rep['waves']['wind_after'] == rep['waves']['wind_before'] + 2
            and rep['sea_surface']['mode'] == 'station' and rep['abyss']['depth'] == 4500 and rep['trench']['depth'] == 8000 and rep['back_to_globe']['earthVisible'] and rep['exited'] and rep['restored_scale'] == 1 and not errors and not external)
        json.dump(rep, open(f'{OUT}/xr-ocean-lab-report.json', 'w'), indent=1); print(json.dumps(rep, indent=1)); await b.close()
        sys.exit(0 if rep['pass'] else 1)
asyncio.run(main())
