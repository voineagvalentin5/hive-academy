"""Earth Atlas browser validation (Playwright, Chromium + SwiftShader, no GPU).
Desktop / iPad / phone: 0 console errors, 0 requests leaving the local server, every layer loads lazily and renders,
coordinate checks (city lat/lon -> screen centre -> pick back), inspector picks on known features, screenshots.
Usage: python3 science/earth/tests/browser.py [BASE_URL] [OUT_DIR] [devices comma list]"""
import asyncio, json, os, sys, time
from urllib.parse import urlparse
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8931/'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/workspace/earth-atlas-work/shots'
ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None
os.makedirs(OUT, exist_ok=True)
HOST = urlparse(BASE).netloc
DEVICES = {
    'desktop': dict(viewport={'width': 1440, 'height': 900}, device_scale_factor=1),
    'ipad': dict(viewport={'width': 820, 'height': 1180}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent='Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'),
    'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'),
}
CITIES = {'Detroit': (42.3314, -83.0458), 'Tokyo': (35.6762, 139.6503), 'Sydney': (-33.8688, 151.2093), 'Cairo': (30.0444, 31.2357), 'Quito': (-0.1807, -78.4678), 'Reykjavik': (64.1466, -21.9426)}
SHOTS = [  # name, layers, view (lat, lon, d), time
    ('01_globe_imagery', 'imagery', (20, -30, 3.2), '2026-06-21T12:00:00Z'),
    ('02_atmosphere_stars_day', 'imagery,atmosphere,stars', (15, -20, 3.0), '2026-12-09T15:00:00Z'),
    ('03_terminator_sunrise', 'imagery,atmosphere,stars', (30, 60, 2.6), '2026-12-09T03:30:00Z'),
    ('04_night_side_city_lights', 'imagery,atmosphere,stars', (40, 10, 2.8), '2026-12-09T23:00:00Z'),
    ('05_plates', 'imagery,atmosphere,stars,plates', (10, -170, 3.4), '2026-12-09T23:00:00Z'),
    ('06_earthquakes_ring_of_fire', 'imagery,atmosphere,stars,plates,earthquakes', (10, 160, 3.3), '2026-12-09T03:00:00Z'),
    ('07_volcanoes_japan', 'imagery,atmosphere,stars,volcanoes,plates', (37, 140, 1.6), '2026-12-09T03:00:00Z'),
    ('08_rivers_lakes_africa', 'imagery,atmosphere,stars,water', (5, 25, 2.2), '2026-12-09T11:00:00Z'),
    ('09_rivers_south_america', 'imagery,atmosphere,stars,water', (-12, -60, 2.0), '2026-12-09T16:00:00Z'),
    ('10_winds_schematic', 'imagery,atmosphere,stars,winds', (15, -40, 3.2), '2026-06-21T14:00:00Z'),
    ('11_grid_reference', 'imagery,atmosphere,stars,grid', (20, 0, 3.2), '2026-12-09T12:00:00Z'),
    ('12_everything', 'imagery,atmosphere,stars,plates,earthquakes,volcanoes,water,grid', (25, 100, 2.6), '2026-12-09T06:00:00Z'),
    ('13_base_globe_no_imagery', 'plates,earthquakes', (0, -100, 3.0), '2026-12-09T18:00:00Z'),
    ('14_ocean_currents', 'imagery,atmosphere,stars,ocean-currents', (20, -40, 3.0), '2026-12-09T15:00:00Z'),
    ('15_ocean_conveyor', 'imagery,atmosphere,stars,ocean-currents,ocean-overturning', (10, -30, 3.2), '2026-12-09T14:00:00Z'),
    ('16_ocean_glint_orbit', 'imagery,atmosphere,stars,ocean-waves', (-5, -150, 3.4), '2026-12-09T22:00:00Z'),
    ('17_ocean_waves_close', 'imagery,atmosphere,stars,ocean-waves', (-8, -148, 1.15), '2026-12-09T22:00:00Z'),
    ('18_ocean_seafloor', 'imagery,atmosphere,stars,ocean-seafloor', (10, -160, 3.0), '2026-12-09T22:00:00Z'),
    ('19_ocean_observed_currents', 'imagery,atmosphere,stars,ocean-observed-currents', (30, -55, 2.4), '2026-12-09T14:00:00Z'),
]
async def run_device(p, name, opts):
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = await b.new_context(**opts); pg = await ctx.new_page()
    errors, external, requests = [], [], []
    pg.on('console', lambda m: errors.append(f'{m.type}: {m.text}') if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append('pageerror ' + str(e)))
    def on_req(r):
        u = urlparse(r.url); requests.append(r.url)
        if u.scheme in ('http', 'https', 'ws', 'wss') and u.netloc != HOST: external.append(r.url)
    pg.on('request', on_req)
    rep = {'device': name, 'checks': {}, 'shots': []}
    t0 = time.time(); await pg.goto(BASE + 'science/earth/?test&time=2026-12-09T15:00:00Z'); await pg.wait_for_function('window.__earthReady === true', timeout=120000)
    rep['ready_s'] = round(time.time() - t0, 2); await asyncio.sleep(0.5)
    st = await pg.evaluate('__earth.state()'); rep['default_layers'] = st['layers']; rep['quality'] = st['quality']
    rep['checks']['lazy_default'] = not any(s in u for u in requests for s in ('layers/plates.js', 'earthquakes.json', 'water.json', 'volcanoes.json', 'layers/winds.js', 'ocean-currents.js', 'ocean-overturning.js', 'ocean-waves.js', 'thermohaline-model.mjs', 'etopo2022_30m', 'oscar_2008_2017', 'xr-ocean-lab.js', 'ocean-seafloor.js', 'ocean-observed-currents.js'))
    rep['first_load_requests'] = len(requests)
    rep['first_load_kb'] = await pg.evaluate("Math.round(performance.getEntriesByType('resource').reduce((a,e)=>a+(e.transferSize||e.encodedBodySize||0),0)/1024)")
    rep['checks']['noindex'] = await pg.evaluate("document.querySelector('meta[name=robots]').content.includes('noindex') && document.querySelector('meta[name=googlebot]').content.includes('noindex')")
    rep['checks']['depth_banner_compact_with_expand'] = await pg.evaluate("(()=>{const h=document.getElementById('hive-depth');const t=h&&h.querySelector('#hd-toggle');return !!(h&&h.classList.contains('hd-is-collapsed')&&t&&/Open guide/.test(t.textContent))})()")
    coords = {}
    for city, (la, lo) in CITIES.items():
        await pg.evaluate(f'__earth.flyTo({la},{lo},2.2,0)'); await asyncio.sleep(0.15)
        r = await pg.evaluate(f'(()=>{{const c=document.getElementById("ea-canvas").getBoundingClientRect();const p=__earth.project({la},{lo});const k=__earth.pickScreen(c.width/2,c.height/2);return {{dx:p.x-c.width/2,dy:p.y-c.height/2,vis:p.visible,lat:k&&k.lat,lon:k&&k.lon}}}})()')
        coords[city] = {'px_off': round((r['dx'] ** 2 + r['dy'] ** 2) ** 0.5, 2), 'pick_err_deg': round(max(abs(r['lat'] - la), abs((r['lon'] - lo + 540) % 360 - 180)), 4), 'visible': r['vis']}
    rep['coords'] = coords; rep['checks']['coords'] = all(v['px_off'] < 1.5 and v['pick_err_deg'] < 0.05 and v['visible'] for v in coords.values())
    await pg.evaluate('__earth.flyTo(0,0,3,0)'); rep['checks']['antipode_hidden'] = not await pg.evaluate('__earth.project(0,180).visible')
    picks = {}
    await pg.evaluate("Promise.all(['plates','earthquakes','volcanoes','water'].map(id=>__earth.enable(id)))")
    await pg.wait_for_function("['plates','earthquakes','volcanoes','water'].every(x=>__earth.state().layers.includes(x))", timeout=60000)
    for key, (la, lo, d, want_layer, want_in_title) in {
        'tohoku_quake': (38.3, 142.37, 1.6, 'earthquakes', 'M9.1'),
        'mid_atlantic_ridge': (-9.5, -13.2, 1.6, 'plates', 'Spreading ridge'),  # PB2002 AF-SA ridge vertex
        'fuji_volcano': (35.36, 138.73, 1.25, 'volcanoes', 'Fujisan'),
        'amazon_river': (-3.1, -58.5, 1.3, 'water', 'Amazon'),
    }.items():
        await pg.evaluate(f'__earth.flyTo({la},{lo},{d},0)'); await asyncio.sleep(0.2)
        r = await pg.evaluate(f'__earth.inspectAt({la},{lo})')
        b_ = (r or {}).get('best') or {}
        picks[key] = {'layer': b_.get('layer'), 'title': b_.get('title'), 'ok': b_.get('layer') == want_layer and want_in_title in (b_.get('title') or '')}
    await pg.evaluate('__earth.flyTo(35.36,138.73,1.25,0)'); await asyncio.sleep(0.3)
    box = await (await pg.query_selector('#ea-canvas')).bounding_box()
    if opts.get('has_touch'): await pg.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    else: await pg.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    await asyncio.sleep(0.4); txt = await pg.inner_text('#ea-inspector'); picks['dom_tap'] = {'text': txt[:160].replace('\n', ' | '), 'ok': 'Fujisan' in txt and 'observed' in txt.lower()}
    rep['picks'] = picks; rep['checks']['picks'] = all(v['ok'] for v in picks.values())
    # ocean layers (Ocean Dynamics Atlas adapters): load lazily, pick, run the V11 box model, waves animate (CPU fallback here: no WebGPU in SwiftShader)
    OC = ['ocean-currents', 'ocean-overturning', 'ocean-waves']
    await pg.evaluate(f"Promise.all({json.dumps(OC)}.map(id=>__earth.enable(id)))"); await pg.wait_for_function(f"{json.dumps(OC)}.every(x=>__earth.state().layers.includes(x))", timeout=60000)
    ocean = {}
    for key, (la, lo, d, want_layer, want_in_title) in {'gulf_stream': (36, -75, 1.6, 'ocean-currents', 'Gulf Stream'), 'conveyor_deep': (8, -34, 1.8, 'ocean-overturning', 'conveyor')}.items():
        await pg.evaluate(f'__earth.flyTo({la},{lo},{d},0)'); await asyncio.sleep(0.2); r = await pg.evaluate(f'__earth.inspectAt({la},{lo})'); b_ = (r or {}).get('best') or {}
        ocean[key] = {'layer': b_.get('layer'), 'title': b_.get('title'), 'ok': b_.get('layer') == want_layer and want_in_title in (b_.get('title') or '')}
    await asyncio.sleep(1.0)
    st = await pg.evaluate("({w:__earth.lm.get('ocean-waves').module.stats(), o:__earth.lm.get('ocean-overturning').module.stats()})")
    ocean['waves'] = {**st['w'], 'ok': st['w']['frames'] > 2 and st['w']['backend'] in ('cpu', 'webgpu')}
    ocean['overturning'] = {'q': round(st['o']['q'], 2), 'heatResidual': st['o']['heatResidual'], 'ok': st['o']['q'] > 10 and abs(st['o']['heatResidual']) < 1e-8 and abs(st['o']['saltResidual']) < 1e-8 and not st['o']['err']}
    row = await pg.query_selector('[data-layer="ocean-overturning"] [data-ot-preset=melt]'); await row.scroll_into_view_if_needed(); await row.click(); await asyncio.sleep(0.3)
    ocean['meltwater_ui'] = {'ok': await pg.evaluate("__earth.lm.get('ocean-overturning').module.stats().preset==='melt' && __earth.lm.get('ocean-overturning').module.stats().fresh===1.5")}
    await pg.click('[data-layer="ocean-overturning"] [data-ot-preset=today]')
    ocean['mode_labels'] = {'ok': await pg.evaluate("['ocean-currents:schematic','ocean-overturning:numerical','ocean-waves:numerical'].every(x=>{const [id,m]=x.split(':');return document.querySelector(`[data-layer=\"${id}\"] .ea-mode--${m}`)})")}
    await pg.evaluate(f"(async()=>{{for(const id of {json.dumps(OC)}) await __earth.enable(id,false);}})()")
    # observed ocean layers (baked ETOPO 2022 seafloor, OSCAR 2008-2017 mean currents)
    await pg.evaluate("__earth.enable('ocean-seafloor')"); await pg.wait_for_function("__earth.state().layers.includes('ocean-seafloor')", timeout=60000)
    await pg.evaluate('__earth.flyTo(25,-60,1.8,0)'); await asyncio.sleep(0.2); r = await pg.evaluate('__earth.inspectAt(25,-60)'); b_ = (r or {}).get('best') or {}
    ocean['seafloor_nares_plain'] = {'title': b_.get('title'), 'ok': b_.get('layer') == 'ocean-seafloor' and 'Sea floor' in (b_.get('title') or '')}
    await pg.evaluate("__earth.enable('ocean-observed-currents')"); await pg.wait_for_function("__earth.state().layers.includes('ocean-observed-currents')", timeout=60000)
    await pg.evaluate('__earth.flyTo(38,-70,1.8,0)'); await asyncio.sleep(0.5); r = await pg.evaluate('__earth.inspectAt(38,-70)'); b_ = (r or {}).get('best') or {}
    ocean['oscar_gulf_stream'] = {'title': b_.get('title'), 'ok': b_.get('layer') == 'ocean-observed-currents' and 'east' in (b_.get('title') or '')}
    ocean['observed_labels'] = {'ok': await pg.evaluate("['ocean-seafloor','ocean-observed-currents'].every(id=>document.querySelector(`[data-layer=\"${id}\"] .ea-mode--observed`) && document.querySelector(`[data-layer=\"${id}\"] .ea-layer__src`).textContent.includes('Date'))")}
    await pg.evaluate("(async()=>{for(const id of ['ocean-seafloor','ocean-observed-currents']) await __earth.enable(id,false);})()")
    rep['ocean'] = ocean; rep['checks']['ocean_layers'] = all(v['ok'] for v in ocean.values())
    rep['checks']['mode_badges'] = await pg.evaluate("[...document.querySelectorAll('.ea-layer')].every(r=>r.querySelector('.ea-mode'))")
    await pg.click('[data-toggle=winds]'); await pg.wait_for_function("__earth.state().layers.includes('winds')", timeout=30000); rep['checks']['toggle_ui'] = True
    await pg.click('[data-toggle=winds]'); await asyncio.sleep(0.2)
    before = await pg.inner_text('#ea-sunread'); await pg.evaluate("(()=>{const h=document.getElementById('ea-hour');h.value='3';h.dispatchEvent(new Event('input'))})()"); await asyncio.sleep(0.2)
    rep['checks']['time_slider'] = before != await pg.inner_text('#ea-sunread')
    stage = await pg.query_selector('#ea-stage')
    shots = SHOTS if name == 'desktop' else [s for s in SHOTS if s[0] in ('02_atmosphere_stars_day', '06_earthquakes_ring_of_fire', '08_rivers_lakes_africa', '10_winds_schematic', '12_everything', '15_ocean_conveyor', '16_ocean_glint_orbit', '18_ocean_seafloor', '17_ocean_waves_close')]
    for sname, layers, (la, lo, d), t in shots:
        want = sorted(set(layers.split(',')))
        await pg.evaluate(f"(async()=>{{const w={json.dumps(want)};for(const e of __earth.lm.entries){{await __earth.enable(e.id, w.includes(e.id));}}__earth.setTime('{t}');__earth.flyTo({la},{lo},{d},0);}})()")
        await pg.wait_for_function(f"(()=>{{const s=__earth.state().layers;return {json.dumps(want)}.every(x=>s.includes(x))&&s.length=={len(want)}}})()", timeout=60000)
        await asyncio.sleep(1.2)
        path = f'{OUT}/{name}_{sname}.png'; await stage.screenshot(path=path); rep['shots'].append(path)
    await pg.evaluate("(async()=>{for(const e of __earth.lm.entries) await __earth.enable(e.id, ['imagery','atmosphere','stars','plates','earthquakes'].includes(e.id)); __earth.flyTo(20,140,2.6,0);})()"); await asyncio.sleep(1.2)
    await pg.screenshot(path=f'{OUT}/{name}_00_page.png'); rep['shots'].append(f'{OUT}/{name}_00_page.png')
    await pg.evaluate("(async()=>{for(const e of __earth.lm.entries) await __earth.enable(e.id, e.id!=='winds' && e.id!=='grid');})()"); await asyncio.sleep(0.5)
    await pg.evaluate("__earth.core.frameMs.length=0"); t1 = time.time()
    for i in range(30): await pg.evaluate(f'__earth.flyTo(20,{i*6},2.6,0)'); await pg.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    rep['perf'] = await pg.evaluate('__earth.stats()'); rep['perf']['wall_ms_per_frame_swiftshader'] = round((time.time() - t1) * 1000 / 30, 1)
    rep['errors'] = errors; rep['external_requests'] = external; rep['total_requests'] = len(requests)
    rep['total_kb_all_layers'] = await pg.evaluate("Math.round(performance.getEntriesByType('resource').reduce((a,e)=>a+(e.transferSize||e.encodedBodySize||0),0)/1024)")
    rep['checks']['no_console_errors'] = not errors; rep['checks']['no_external_requests'] = not external
    await b.close(); return rep
async def main():
    out = []
    async with async_playwright() as p:
        for name, opts in DEVICES.items():
            if ONLY and name not in ONLY: continue
            r = await run_device(p, name, opts); out.append(r)
            print(name, 'checks:', json.dumps(r['checks']), 'errors:', r['errors'][:5], 'external:', r['external_requests'][:5])
    json.dump(out, open(f'{OUT}/browser-report.json', 'w'), indent=1)
    ok = all(all(r['checks'].values()) for r in out); print('ALL PASS' if ok else 'FAILURES'); sys.exit(0 if ok else 1)
asyncio.run(main())
