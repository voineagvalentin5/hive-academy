// Earth Atlas page: builds the shared core, the layer list, inspector, time bar, fly-to regions and VR button.
import { EarthCore, detectQuality, fmtLat, fmtLon } from './core/core.js';
import { LayerManager, DATA_MODES } from './core/layer-manager.js';
import { XRSupport } from './core/xr.js';
import { MANIFEST, CATEGORIES } from './layers/manifest.js';
import { esc } from './core/draw.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search), hash = new URLSearchParams(location.hash.slice(1));
const REGIONS = [
  ['World', 20, -30, 3.2], ['Pacific Ring of Fire', 10, -170, 3.4], ['Himalaya', 30, 84, 1.7], ['Mid-Atlantic Ridge', 20, -35, 2.4], ['Iceland', 64.9, -18.5, 1.45],
  ['East African Rift', 0, 36, 1.75], ['Andes', -22, -68, 1.9], ['Japan', 37, 140, 1.6], ['Amazon', -4, -60, 1.75], ['Nile', 20, 32, 1.9], ['San Andreas Fault', 36, -120, 1.45],
];
// Where the page opens: of these well-known sides of the Earth, the one closest to where the Sun stands overhead, so it never opens on the night side.
const SIDES = [[24, -95], [2, -60], [14, 16], [22, 78], [2, 128]];
const sunnySide = (lon) => SIDES.reduce((best, s) => { const off = (v) => Math.abs((v[1] - lon + 540) % 360 - 180); return off(s) < off(best) ? s : best; });
function boot() {
  const canvas = $('ea-canvas');
  const timeArg = params.get('time') || hash.get('time');
  let t0 = timeArg ? Date.parse(timeArg) : Date.now(); if (!Number.isFinite(t0)) t0 = Date.now();
  let core;
  try { core = new EarthCore({ canvas, labelHost: $('ea-labels'), quality: detectQuality(), time: t0 }); }
  catch (err) { $('ea-boot').textContent = 'The 3D globe could not start on this device (WebGL is needed). The sources and explanations below still work.'; console.warn(err); return; }
  const lm = new LayerManager(core, MANIFEST); const xr = new XRSupport(core, lm);
  core.reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ---------------------------------------------------------------- layer list
  const list = $('ea-layers'); const rows = new Map();
  for (const [cat, label] of CATEGORIES) {
    const items = MANIFEST.filter((m) => m.category === cat); if (!items.length) continue;
    const sec = document.createElement('section'); sec.className = 'ea-cat'; sec.innerHTML = `<h3 class="ea-cat__h">${esc(label)}</h3>`; list.append(sec);
    for (const m of items) {
      const row = document.createElement('div'); row.className = 'ea-layer'; row.dataset.layer = m.id;
      row.innerHTML = `<button type="button" class="ea-layer__toggle" aria-pressed="false" data-toggle="${m.id}"><span class="ea-switch" aria-hidden="true"></span><span class="ea-layer__t">${esc(m.title)}</span></button>
        <span class="ea-mode ea-mode--${m.dataMode}" title="${esc(DATA_MODES[m.dataMode].note)}">${esc(DATA_MODES[m.dataMode].label)}</span>
        <p class="ea-layer__s">${esc(m.summary)}</p><div class="ea-legend" hidden></div><p class="ea-layer__src" hidden></p>`;
      sec.append(row); rows.set(m.id, row);
      row.querySelector('[data-toggle]').addEventListener('click', () => { const e = lm.get(m.id); lm.setEnabled(m.id, !(e.enabled || e.wanted)); });
    }
  }
  lm.addEventListener('change', (e) => {
    const { id, state, entry } = e.detail, row = rows.get(id); if (!row) return; const btn = row.querySelector('[data-toggle]');
    btn.setAttribute('aria-pressed', String(state === 'on' || state === 'loading')); row.classList.toggle('is-loading', state === 'loading'); row.classList.toggle('is-on', state === 'on'); row.classList.toggle('is-error', state === 'error');
    const lg = row.querySelector('.ea-legend'), src = row.querySelector('.ea-layer__src');
    if (state === 'on') { const mod = entry.module; lg.hidden = false; lg.replaceChildren();
      if (mod.legend) { const r = mod.legend(lg); if (Array.isArray(r)) lg.innerHTML = '<p class="ea-legend__row">' + r.map((x) => `<span class="ea-sw" style="background:${x.color}"></span>${esc(x.label)}`).join(' ') + '</p>'; }
      if (mod.modeNote) lg.insertAdjacentHTML('afterbegin', `<p class="ea-legend__note">${esc(mod.modeNote)}</p>`);
      src.hidden = false; src.innerHTML = `<b>Source:</b> ${esc(mod.source?.name || '')}${mod.source?.date ? ` · <b>Date:</b> ${esc(mod.source.date)}` : ''}`; }
    else { lg.hidden = true; src.hidden = true; }
    if (state === 'error') { lg.hidden = false; lg.innerHTML = '<p class="ea-legend__note">This layer could not load. Try again, or reload the page.</p>'; }
    updateCredits(); saveHash();
  });
  function updateCredits() { const on = lm.entries.filter((e) => e.enabled && e.module); $('ea-credits').innerHTML = on.length ? on.map((e) => `<span>${esc(e.module.attribution)}</span>`).join(' ') : 'Turn on a layer to see its source.'; }
  // ---------------------------------------------------------------- inspector
  core.addEventListener('inspect', (e) => {
    const d = e.detail, box = $('ea-inspector');
    if (!d) { box.innerHTML = '<p class="ea-insp__hint">Tap or click the globe to inspect a place.</p>'; return; }
    const b = d.best, mode = b?.layer ? DATA_MODES[b.layer.dataMode] : null;
    box.innerHTML = `${b ? `<p class="ea-insp__kicker"><span class="ea-dot" style="background:${esc(b.color || '#ffd36b')}"></span>${esc(b.layer.title)} <span class="ea-mode ea-mode--${b.layer.dataMode}">${esc(mode.label)}</span></p><h3 class="ea-insp__t">${esc(b.title)}</h3>${b.subtitle ? `<p class="ea-insp__s">${esc(b.subtitle)}</p>` : ''}` : `<h3 class="ea-insp__t">${esc(fmtLat(d.hit.lat))}, ${esc(fmtLon(d.hit.lon))}</h3>`}
      <dl class="ea-insp__dl">${[...(b?.rows || []), ...d.context, ...d.base].map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${b?.layer?.source ? `<p class="ea-insp__src">Source: ${esc(b.layer.source.name)}${b.layer.source.date ? ' · ' + esc(b.layer.source.date) : ''}</p>` : ''}
      <button type="button" class="ea-btn ea-btn--ghost" data-flyhere>Zoom to here</button>`;
    box.querySelector('[data-flyhere]').addEventListener('click', () => core.flyTo(d.hit.lat, d.hit.lon, Math.max(1.3, core.orbit.t.d * 0.6)));
  });
  // ---------------------------------------------------------------- time bar
  const dateIn = $('ea-date'), hourIn = $('ea-hour'), play = $('ea-play'), rate = $('ea-rate'), readout = $('ea-sunread');
  function syncTime() {
    const d = core.clock.date; dateIn.value = d.toISOString().slice(0, 10); hourIn.value = String(d.getUTCHours() + d.getUTCMinutes() / 60);
    $('ea-hour-out').textContent = d.toISOString().slice(11, 16) + ' UTC';
    const s = core.subsolar; readout.textContent = `Sun overhead at ${fmtLat(s.lat)}, ${fmtLon(s.lon)}`;
    play.setAttribute('aria-pressed', String(core.clock.playing)); play.textContent = core.clock.playing ? 'Pause' : 'Play';
  }
  let hashTimer = 0; core.clock.addEventListener('change', () => { syncTime(); clearTimeout(hashTimer); hashTimer = setTimeout(saveHash, 400); }); core.clock.addEventListener('play', syncTime);
  dateIn.addEventListener('change', () => { const d = core.clock.date, v = Date.parse(dateIn.value + 'T00:00:00Z'); if (Number.isFinite(v)) core.clock.set(v + (d.getUTCHours() * 3600 + d.getUTCMinutes() * 60) * 1000); });
  hourIn.addEventListener('input', () => { const d = core.clock.date, day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); core.clock.set(day + Number(hourIn.value) * 3600000); });
  play.addEventListener('click', () => core.clock.play()); rate.addEventListener('change', () => core.clock.setRate(Number(rate.value))); core.clock.setRate(Number(rate.value));
  $('ea-now').addEventListener('click', () => core.clock.set(Date.now())); syncTime();
  // ---------------------------------------------------------------- regions, zoom, VR
  const reg = $('ea-regions'); for (const [name, la, lo, d] of REGIONS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ea-chip'; b.textContent = name; b.addEventListener('click', () => core.flyTo(la, lo, d)); reg.append(b); }
  $('ea-zin').addEventListener('click', () => core.orbit.zoom(0.8)); $('ea-zout').addEventListener('click', () => core.orbit.zoom(1.25)); $('ea-reset').addEventListener('click', () => core.flyTo(...sunnySide(core.subsolar.lon), 3.2));
  const vrBtn = $('ea-vr'); xr.addEventListener('support', () => { vrBtn.hidden = !xr.supported; }); xr.addEventListener('change', () => { vrBtn.textContent = xr.session ? 'Exit VR' : 'Enter VR'; });
  vrBtn.addEventListener('click', () => xr.toggle().catch((err) => { console.warn('xr', err); vrBtn.textContent = 'VR unavailable'; }));
  // ---------------------------------------------------------------- initial state
  const want = (params.get('layers') || hash.get('layers'))?.split(',').filter(Boolean) ?? MANIFEST.filter((m) => m.defaultOn).map((m) => m.id);
  const view = (params.get('view') || hash.get('view'))?.split(',').map(Number);
  if (view && view.length === 3 && view.every(Number.isFinite)) core.flyTo(view[0], view[1], view[2], 0);
  else core.flyTo(...sunnySide(core.subsolar.lon), 3.2, 0);
  function saveHash() { if (params.has('test')) return; const o = core.orbit; const h = new URLSearchParams({ layers: lm.enabledIds().join(','), view: [o.t.lat.toFixed(1), (((o.t.lon + 540) % 360) - 180).toFixed(1), o.t.d.toFixed(2)].join(','), time: new Date(core.clock.ms).toISOString().slice(0, 16) + 'Z' }); history.replaceState(history.state, '', location.pathname + location.search + '#' + h.toString()); }
  core.orbit.onChange = () => { core.requestRender(); clearTimeout(hashTimer); hashTimer = setTimeout(saveHash, 600); };
  const ready = Promise.all(want.map((id) => lm.setEnabled(id, true)));
  ready.then(() => { $('ea-boot').hidden = true; window.__earthReady = true; core.requestRender(); });
  $('ea-inspector').innerHTML = '<p class="ea-insp__hint">Tap or click the globe to inspect a place.</p>';
  // ---------------------------------------------------------------- test hook (no network, read-only helpers)
  window.__earth = { core, lm, xr, ready,
    enable: (id, on = true) => lm.setEnabled(id, on), state: () => ({ layers: lm.enabledIds(), loaded: lm.entries.filter((e) => e.loaded).map((e) => e.id), view: { lat: core.orbit.lat, lon: core.orbit.lon, d: core.orbit.d }, time: new Date(core.clock.ms).toISOString(), quality: core.quality }),
    flyTo: (la, lo, d, ms = 0) => core.flyTo(la, lo, d, ms), setTime: (iso) => core.clock.set(Date.parse(iso)),
    project: (la, lo) => { const p = core.project(core.latLonToVector3(la, lo, 1)); return p; },
    pickScreen: (x, y) => { const r = canvas.getBoundingClientRect(); const h = core.pickAt(r.left + x, r.top + y); return h && { lat: h.lat, lon: h.lon, kmPerPx: h.kmPerPx }; },
    inspectAt: (la, lo) => { const pr = core.project(core.latLonToVector3(la, lo, 1)), r = canvas.getBoundingClientRect(); const d = core.inspect(core.pickAt(r.left + pr.x, r.top + pr.y)); return d && { best: d.best && { title: d.best.title, layer: d.best.layer.id, rows: d.best.rows }, context: d.context, base: d.base }; },
    stats: () => core.stats(), render: () => { core.requestRender(); },
  };
}
boot();
