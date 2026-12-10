"""Emulated Meta Quest 3 WebXR check (iwer, MIT, test-only; injected by the test, never shipped with the page).
Enter VR from the page button, render frames, turn the globe with the thumbstick, point + trigger to inspect, exit.
Usage: python3 science/earth/tests/xr_quest.py [BASE_URL] [OUT_DIR] [IWER_JS]"""
import asyncio, json, os, sys
from urllib.parse import urlparse
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8931/'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/workspace/earth-atlas-work/shots/vr'
IW = open(sys.argv[3] if len(sys.argv) > 3 else '/workspace/hive-academy-vr-tools/node_modules/iwer/build/iwer.min.js').read()
INIT = IW + "\n;(function(){const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});window.__xrDevice=d;})();"
os.makedirs(OUT, exist_ok=True)
async def main():
    rep, errors, external = {}, [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        c = await b.new_context(viewport={'width': 1280, 'height': 720}); await c.add_init_script(INIT); pg = await c.new_page()
        pg.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append('pageerror ' + str(e)))
        pg.on('request', lambda r: external.append(r.url) if urlparse(r.url).netloc not in ('', urlparse(BASE).netloc) and urlparse(r.url).scheme.startswith('http') else None)
        await pg.goto(BASE + 'science/earth/?test&time=2026-12-09T15:00:00Z&layers=' + os.environ.get('LAYERS', 'imagery,atmosphere,stars,plates,earthquakes')); await pg.wait_for_function('window.__earthReady === true', timeout=120000)
        await pg.wait_for_function("!document.getElementById('ea-vr').hidden", timeout=20000)
        rep['supported'] = await pg.evaluate('__earth.xr.supported'); rep['button_visible'] = await pg.evaluate("!document.getElementById('ea-vr').hidden")
        await pg.click('#ea-vr'); await asyncio.sleep(3)
        rep['presenting'] = await pg.evaluate('__earth.core.renderer.xr.isPresenting'); rep['quality_in_vr'] = await pg.evaluate('__earth.core.quality')
        rep['earth_scale'] = await pg.evaluate('__earth.core.earth.scale.x'); f0 = await pg.evaluate('__earth.xr.frames')
        await pg.screenshot(path=f'{OUT}/01_enter_vr_tabletop_globe.png'); await asyncio.sleep(1)
        rep['frames_rendered'] = await pg.evaluate('__earth.xr.frames') - f0
        y0 = await pg.evaluate('__earth.core.earth.rotation.y')
        await pg.evaluate("__xrDevice.controllers.right.updateAxes('thumbstick',1,0)"); await asyncio.sleep(1.0); await pg.evaluate("__xrDevice.controllers.right.updateAxes('thumbstick',0,0)"); await asyncio.sleep(0.3)
        rep['thumbstick_turn_deg'] = round((await pg.evaluate('__earth.core.earth.rotation.y') - y0) * 57.2958, 1)
        await pg.screenshot(path=f'{OUT}/02_after_thumbstick_turn.png')
        # aim the right controller at the globe centre and pull the trigger
        await pg.evaluate("""(()=>{const d=__xrDevice, r=d.controllers.right; const e=__earth.core.earth.position; const p=r.position; 
            const dir={x:e.x-p.x,y:e.y-p.y,z:e.z-p.z}; const yaw=Math.atan2(-dir.x,-dir.z), pitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z));
            const cy=Math.cos(yaw/2), sy=Math.sin(yaw/2), cp=Math.cos(pitch/2), sp=Math.sin(pitch/2);
            r.quaternion.set(sp*cy, sy*cp, -sp*sy, cy*cp); })()""")
        await asyncio.sleep(0.5)
        await pg.evaluate("__xrDevice.controllers.right.updateButtonValue('trigger',1)"); await asyncio.sleep(0.5); await pg.evaluate("__xrDevice.controllers.right.updateButtonValue('trigger',0)"); await asyncio.sleep(0.8)
        sel = await pg.evaluate("(()=>{const s=__earth.xr.lastSelect; return s ? {lat:s.hit.lat, lon:s.hit.lon, best:s.best&&s.best.title, panel:__earth.xr.panel.visible} : null})()")
        rep['trigger_inspect'] = sel
        await pg.screenshot(path=f'{OUT}/03_trigger_inspect_panel.png')
        rep['perf'] = await pg.evaluate('__earth.stats()')
        await pg.evaluate('__earth.xr.toggle()'); await asyncio.sleep(1.5); rep['exited'] = not await pg.evaluate('__earth.core.renderer.xr.isPresenting')
        rep['restored_scale'] = await pg.evaluate('__earth.core.earth.scale.x'); rep['quality_after'] = await pg.evaluate('__earth.core.quality')
        await pg.screenshot(path=f'{OUT}/04_after_exit.png')
        rep['errors'] = errors; rep['external_requests'] = external
        rep['pass'] = bool(rep['supported'] and rep['presenting'] and rep['frames_rendered'] > 5 and abs(rep['thumbstick_turn_deg']) > 20 and sel and sel['panel'] and rep['exited'] and rep['restored_scale'] == 1 and not errors and not external)
        json.dump(rep, open(f'{OUT}/xr-report.json', 'w'), indent=1); print(json.dumps(rep, indent=1)); await b.close()
        sys.exit(0 if rep['pass'] else 1)
asyncio.run(main())
