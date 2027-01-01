// Surround Studio: puts the sound, the 3D stage, the headset and the page together.
import { createEngine } from './engine.mjs';
import { handSpeed, inReach, MOVES, pointOf, punchIn, sceneFor, SCENES, throwSpin, toAngles, toPoint } from './moves.mjs';
import { COLORS, createStage } from './stage.mjs';
import { setupXR } from './xr.mjs';
import { isSaved, keepSongs, possible, saveAll, SIZE } from './offline.mjs';
const $ = (id) => document.getElementById(id), engine = createEngine(), still = matchMedia('(prefers-reduced-motion: reduce)').matches, clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, MOST = 12;
const DEMO = { title: 'Six Lanterns', seconds: 48, parts: [['Drums', 'drums'], ['Bass', 'bass'], ['Keys', 'keys'], ['Plucks', 'plucks'], ['Lead', 'lead'], ['Choir', 'choir']] };
const look = { title: '', song: 1, stems: [], room: 0.25, selected: 0, recording: false, flat: false, ready: false, saving: false, source: '' }; let stage = null, xr = null, past = [], takes = new Map(), dirty = true, busy = null;
const say = (t) => { $('says').textContent = t; };

// ---- the song ----
const fresh = (name, i) => ({ name, color: COLORS[i % COLORS.length], az: 0, el: 0, r: 1.6, volume: 1, mute: false, solo: false, width: 40, move: 'still', period: 12, way: 1, from: 0, path: null, held: null });
const plain = (s) => { const { held, ...rest } = s; return { ...rest, path: s.path ? s.path.map((p) => [...p]) : null }; };
const keepKey = () => 'hive-surround-v1:' + look.title + ':' + look.stems.map((s) => s.name).join('|') + ':' + Math.round(look.song);
const keep = () => { try { localStorage.setItem(keepKey(), JSON.stringify({ stems: look.stems.map(plain), room: look.room })); } catch (e) { /* storage is off or full; nothing else depends on it */ } };
function remember() { past.push(JSON.stringify({ stems: look.stems.map(plain), room: look.room })); if (past.length > 40) past.shift(); $('undo').disabled = false; }
function restore(text) { const o = JSON.parse(text); if (!Array.isArray(o.stems) || o.stems.length !== look.stems.length) return false; o.stems.forEach((s, i) => { const t = look.stems[i]; for (const k of ['az', 'el', 'r', 'volume', 'width', 'period', 'way', 'from']) if (Number.isFinite(s[k])) t[k] = s[k]; t.mute = !!s.mute; t.solo = !!s.solo; t.move = MOVES[s.move] ? s.move : 'still'; t.path = Array.isArray(s.path) ? s.path : null; t.held = null; }); look.room = Number.isFinite(o.room) ? o.room : 0.25; engine.room(look.room); dirty = true; return true; }
function undo() { if (!past.length) return; restore(past.pop()); $('undo').disabled = !past.length; keep(); say('Undone.'); }
function setSong(title, seconds, parts, source) {
  look.title = title; look.song = seconds; look.source = source; look.stems = parts.map((p, i) => fresh(p.name, i)); look.selected = 0; look.recording = false; past = []; takes.clear(); $('undo').disabled = true; engine.load(parts.map((p) => p.buffer), seconds); Object.assign(document.body.dataset, { source }); applyScene(source === 'demo' ? 'planets' : 'around');
  let kept = null; try { kept = localStorage.getItem(keepKey()); } catch (e) { /* storage is off */ } let back = false; if (kept) try { back = restore(kept); } catch (e) { /* an old or broken note; start fresh */ }
  stage?.setStems(look.stems); buildList(); look.ready = true; setFlat(false); dirty = true; $('time').max = seconds; $('song-name').textContent = title; $('song-length').textContent = clock(seconds); $('demo').disabled = !!busy || source === 'demo'; return back;
}
const applyScene = (id) => sceneFor(id, look.stems).forEach((s, i) => Object.assign(look.stems[i], s, { held: null, from: 0 }));
async function fill(buffer, seconds) { if (Math.abs(buffer.duration - seconds) < 0.02 || buffer.duration > seconds) return buffer; const b = new AudioBuffer({ length: Math.round(seconds * buffer.sampleRate), numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate }); for (let c = 0; c < buffer.numberOfChannels; c++) b.copyToChannel(buffer.getChannelData(c), c); return b; }
async function loadDemo() {
  load('Loading the song'); try { let n = 0; const parts = await Promise.all(DEMO.parts.map(async ([name, file]) => { const r = await fetch(`song/${file}.mp3`); if (!r.ok) throw Error('missing'); const buffer = await engine.decode(await r.arrayBuffer()); step(++n / 6); return { name, buffer }; })); const back = setSong(DEMO.title, DEMO.seconds, parts, 'demo'); say(back ? 'Your places and moves from last time are back. Press Play.' : 'Put on headphones and press Play. Then grab a ball and move it.'); } catch (e) { say('The song could not be loaded. Check your connection, or open your own tracks.'); } load(null);
}
const nameOf = (f) => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 28) || 'Track';
// Every chosen file is tried: some phones and headsets do not label sound files as sound.
const show = () => { const r = $('view').getBoundingClientRect(); if (r.top < -40 || r.top > innerHeight * 0.5) $('view').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); };      // on a phone the buttons are below the picture
async function openTracks(files) {
  const list = [...files]; if (list.length > MOST) return say(`Choose up to ${MOST} tracks.`); if (!list.length) return; engine.pause(); load('Opening your tracks'); show(); const parts = [], bad = [];
  for (const f of list) { try { parts.push({ name: nameOf(f), buffer: await engine.decode(await f.arrayBuffer()) }); } catch (e) { bad.push(f.name); } step((parts.length + bad.length) / list.length); }
  load(null); dirty = true; if (!parts.length) return say(cannot(bad)); const seconds = Math.max(...parts.map((p) => p.buffer.duration)); for (const p of parts) p.buffer = await fill(p.buffer, seconds);
  setSong(parts.length === 1 ? parts[0].name : 'My song', seconds, parts, 'tracks'); say([`Your ${parts.length === 1 ? 'track is' : `${parts.length} tracks are`} ready. Press Play.`, parts.length === 1 ? 'To move its drums, bass and voice apart, use “Split a finished song”.' : '', bad.length ? `Could not read: ${bad.join(', ')}.` : ''].join(' ').trim());
}
const cannot = (bad) => `This browser could not read ${bad.join(', ')}, so “${look.title}” is still loaded. Try an MP3 or WAV file. Songs from a streaming app are locked and cannot be opened.`;
// Your song is there and plays at once, as one ball. The four parts take its place, at the same moment of the song, when they are ready.
async function split(file) {
  engine.pause(); const stop = new AbortController(); load('Reading your song'); show(); let song; try { song = await engine.decode(await file.arrayBuffer()); } catch (e) { load(null); return say(cannot([file.name])); }
  const title = nameOf(file); setSong(title, song.duration, [{ name: 'Whole song', buffer: song }], 'whole'); const cancel = () => stop.abort();
  try {
    const { LONGEST, splitSong } = await import('./split/split.mjs'); if (song.duration > LONGEST) throw Error(`It is ${clock(song.duration)} long, and the splitter takes up to ${LONGEST / 60} minutes.`);
    load('Getting the splitter ready', cancel, true); say('This is your song, still in one piece. You can play it now. The four parts take its place when they are ready.'); let t0 = 0, k0 = 0;
    const parts = await splitSong(song, { signal: stop.signal, gentle: matchMedia('(pointer: coarse)').matches || !!xr?.supported || navigator.deviceMemory < 8, onStep: (k, text) => { if (!t0 || k < k0) { t0 = performance.now(); k0 = k; } const took = (performance.now() - t0) / 1000, left = k - k0 > 0.1 ? Math.ceil(took / (k - k0) * (1 - k)) : 0; load(text + (left ? ` · about ${left < 90 ? left + ' s' : Math.round(left / 60) + ' min'} left` : ''), cancel, true); step(k); } });
    const t = engine.now(), on = engine.playing; finishTakes(); setSong(title, song.duration, parts, 'split'); engine.seek(t); if (on) await engine.play(look.stems); say('Your song is now in four parts. Grab one and move it. Press Solo to hear how clean it is; some sounds end up in the wrong part.');
  } catch (e) { say(e.name === 'AbortError' ? 'Stopped. Your song stays in one piece, and you can still move it.' : `Your song could not be split, so it stays in one piece. ${navigator.onLine ? e.message : 'You are offline and the splitter is not saved on this device yet. Press “Save for offline” when you have internet.'}`); } load(null);
}
let done = 0; function load(message, cancel, aside) { busy = message; $('busy').hidden = !message; $('busy').classList.toggle('is-aside', !!aside); if (message) { text($('busy-text'), message); $('busy-stop').hidden = !cancel; $('busy-stop').onclick = cancel || null; } else step(0); for (const id of ['demo', 'open-tracks', 'open-split', 'save-ears', 'save-five']) $(id).disabled = !!message; $('demo').disabled = !!message || look.source === 'demo'; }
const step = (k) => { done = k; $('busy-bar').value = k; };

// ---- what the page, the mouse and the headset can do ----
const setFlat = (on) => { look.flat = on; engine.flat(on); $('flat').setAttribute('aria-pressed', String(on)); };
const app = {
  say, undo, state: () => ({ busy, done, title: look.title, now: engine.now(), song: look.song, playing: engine.playing, recording: look.recording, selected: look.selected, stem: look.stems[look.selected] }),
  async toggle() { if (!look.ready) return; if (engine.playing) { finishTakes(); look.recording = false; engine.pause(); } else { await engine.play(look.stems); if (look.flat) engine.flat(true); } dirty = true; },
  async record() { if (!look.ready) return; if (look.recording) { finishTakes(); look.recording = false; say('Recording is off. Your moves play with the song.'); } else { setFlat(false); look.recording = true; if (!engine.playing) await engine.play(look.stems); say('Recording: grab a ball and move it. It will move like that every time.'); } dirty = true; },
  select(i) { if (look.stems[i] && look.selected !== i) { look.selected = i; dirty = true; paint(); } },
  hold(i, p) { const s = look.stems[i]; if (!s) return; if (!s.held) { remember(); dirty = true; } s.held = inReach(p); if (look.recording && engine.playing) note(i, s.held); },
  drop(i) { const s = look.stems[i]; if (s?.held) { s.held = null; past.pop(); $('undo').disabled = !past.length; takes.delete(i); } },
  letGo(i, speed = [0, 0, 0]) {
    const s = look.stems[i]; if (!s?.held) return; const p = s.held, t = engine.now(); if (takes.has(i)) { finishTake(i); s.held = null; }
    else { s.held = null; const had = s.move, a = toAngles(p); Object.assign(s, a, { from: t }); const spin = throwSpin(p, speed); if (spin) { Object.assign(s, spin, { move: 'circle' }); say(`${s.name} circles around you. Grab it to stop it.`); } else if (had === 'path') { s.move = 'still'; say(`${s.name} stays here now. Undo brings its recorded moves back.`); } else if (had === 'circle') s.move = 'still'; }
    dirty = true; keep();
  },
  setMove(i, move) { const s = look.stems[i]; if (!s || (move === 'path' && !s.path?.length)) return; remember(); const t = engine.now(); if (move !== 'path' && s.move !== 'path') { const p = pointOf(s, t, look.song); if (s.move === 'circle' || move === 'still') Object.assign(s, toAngles(p)); } s.from = t; s.move = move; dirty = true; keep(); say(`${s.name} ${MOVES[move].says}.`); },
  setScene(id) { if (!look.ready) return; remember(); applyScene(id); dirty = true; keep(); say(SCENES[id].says); },
  mute(i) { const s = look.stems[i]; if (!s) return; s.mute = !s.mute; dirty = true; keep(); },
  nudgeVolume(i, d) { const s = look.stems[i]; if (!s) return; s.volume = Math.min(1.5, Math.max(0, s.volume + d)); dirty = true; }
};
function note(i, p) { const t = engine.now(); let take = takes.get(i); if (take && t < take[take.length - 1][0] - 0.5) { finishTake(i); take = null; } if (!take) takes.set(i, take = []); if (!take.length || t - take[take.length - 1][0] > 1 / 40) take.push([t, ...p]); }
function finishTake(i) { const s = look.stems[i], take = takes.get(i); takes.delete(i); if (!s || !take?.length) return; if (take.length === 1) take.push([Math.min(look.song, take[0][0] + 0.02), ...take[0].slice(1)]); s.path = punchIn(s.path, take, look.song); s.move = 'path'; dirty = true; keep(); }
const finishTakes = () => [...takes.keys()].forEach(finishTake);

// ---- the list and the sliders ----
function buildList() {
  $('stems').replaceChildren(...look.stems.map((s, i) => { const li = document.createElement('li'); li.className = 'st-stem'; li.style.setProperty('--c', s.color); li.innerHTML = '<button type="button" class="st-name"><i aria-hidden="true"><b></b></i><span></span><small></small></button><button type="button" class="st-mini" data-do="mute">Mute</button><button type="button" class="st-mini" data-do="solo">Solo</button>'; li.querySelector('span').textContent = s.name; li.querySelector('.st-name').onclick = () => app.select(i); li.querySelector('[data-do=mute]').onclick = () => { remember(); app.mute(i); }; li.querySelector('[data-do=solo]').onclick = () => { remember(); s.solo = !s.solo; dirty = true; keep(); }; for (const b of li.querySelectorAll('.st-mini')) b.setAttribute('aria-label', `${b.textContent} ${s.name}`); return li; }));
}
const side = (az) => { const a = Math.abs(az); if (a < 12) return 'in front'; if (a > 168) return 'behind'; return `${a < 60 ? 'front ' : a > 120 ? 'back ' : ''}${az > 0 ? 'right' : 'left'}`; };
const SLIDERS = { az: ['s-az', (v) => `${Math.round(v)}° ${side(v)}`], el: ['s-el', (v) => `${Math.round(v)}° ${v > 4 ? 'up' : v < -4 ? 'down' : 'ear height'}`], r: ['s-r', (v) => `${v.toFixed(2)} m`], volume: ['s-vol', (v) => `${Math.round(v * 100)}%`], width: ['s-width', (v) => `${Math.round(v)}°`], period: ['s-period', (v) => `${Math.round(v)} s a turn`] };
for (const [k, [id]] of Object.entries(SLIDERS)) { let open = false; $(id).addEventListener('input', () => { const s = look.stems[look.selected]; if (!s) return; if (!open) { remember(); open = true; } const v = +$(id).value; if ('az el r'.includes(k) && s.move !== 'still') { if (s.move === 'path') { Object.assign(s, toAngles(pointOf(s, engine.now(), look.song))); s.move = 'still'; say(`${s.name} stays here now. Undo brings its recorded moves back.`); } else if (k === 'az') s.from = engine.now(); } s[k] = v; dirty = true; paint(); }); $(id).addEventListener('change', () => { open = false; keep(); }); }
{ let open = false; $('room').addEventListener('input', () => { if (!open) { remember(); open = true; } look.room = +$('room').value; engine.room(look.flat ? 0 : look.room); dirty = true; }); $('room').addEventListener('change', () => { open = false; keep(); }); }
for (const m of Object.keys(MOVES)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'st-btn'; b.dataset.move = m; b.textContent = MOVES[m].name; b.onclick = () => app.setMove(look.selected, m); $('moves').append(b); }
for (const id of Object.keys(SCENES)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'st-btn'; b.dataset.scene = id; b.textContent = SCENES[id].name; b.onclick = () => app.setScene(id); $('scenes').append(b); }
const press = (el, on) => { const v = String(!!on); if (el.getAttribute('aria-pressed') !== v) el.setAttribute('aria-pressed', v); }, text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function paint() {
  dirty = false; const s = look.stems[look.selected]; press($('play'), engine.playing); text($('play'), engine.playing ? 'Pause' : 'Play'); press($('record'), look.recording); text($('record'), look.recording ? 'Stop recording' : 'Record my moves'); $('view').classList.toggle('is-recording', look.recording); if (!s) return; text($('stem-title'), s.name); $('stem-card').style.setProperty('--c', s.color);
  [...$('stems').children].forEach((li, i) => { const t = look.stems[i]; press(li.querySelector('.st-name'), i === look.selected); press(li.querySelector('[data-do=mute]'), t.mute); press(li.querySelector('[data-do=solo]'), t.solo); text(li.querySelector('small'), t.move === 'still' ? side(t.az) : MOVES[t.move].name); });
  for (const b of $('moves').children) { press(b, b.dataset.move === s.move); if (b.dataset.move === 'path') b.hidden = !s.path?.length; } $('period-row').hidden = s.move === 'still' || s.move === 'path'; $('width-row').hidden = !stereo(look.selected); showSliders(s);
  $('room').value = look.room; text($('o-room'), `${Math.round(look.room * 100)}%`);
}
const stereo = (i) => (engine.stats().points[i]?.length ?? 2) > 1;
function showSliders(s) { const a = s.held ? toAngles(s.held) : s.move === 'path' ? toAngles(pointOf(s, engine.now(), look.song)) : s; for (const [k, [id, show]] of Object.entries(SLIDERS)) { const v = 'az el r'.includes(k) ? a[k] : s[k]; if (document.activeElement !== $(id) || s.held) $(id).value = v; const t = show(v); text($('o-' + id), t); $(id).setAttribute('aria-valuetext', t); } }

// ---- mouse, touch and keyboard on the stage ----
const canvas = $('scene'); let grab = null; const touches = new Map(), spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
canvas.addEventListener('touchstart', (e) => { const r = canvas.getBoundingClientRect(), t = e.touches[0]; if (e.touches.length > 1 || (stage && stage.pick(t.clientX - r.left, t.clientY - r.top) >= 0)) e.preventDefault(); }, { passive: false });
canvas.addEventListener('pointerdown', (e) => { if (!stage || (e.pointerType === 'mouse' && e.button)) return; const [x, y] = spot(e); touches.set(e.pointerId, [x, y]); if (touches.size > 1) { if (grab?.stem >= 0) app.letGo(grab.stem); const [p, q] = [...touches.values()]; grab = { pinch: Math.hypot(p[0] - q[0], p[1] - q[1]) }; return; } const i = stage.pick(x, y); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is already gone */ }
  grab = { stem: i, x, y, id: e.pointerId, moved: false }; if (i >= 0) { app.select(i); const o = stage.balls[i].at.toArray(), c = stage.screen(i); Object.assign(grab, { from: o, dx: c.x - x, dy: c.y - y, trail: [] }); } canvas.classList.add('is-held'); });
canvas.addEventListener('pointermove', (e) => { if (!stage) return; const [x, y] = spot(e); if (!grab) { if (e.pointerType === 'mouse') canvas.classList.toggle('is-over', stage.pick(x, y) >= 0); return; } if (touches.has(e.pointerId)) touches.set(e.pointerId, [x, y]); if (grab.pinch) { if (touches.size === 2) { const [p, q] = [...touches.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); stage.zoom(grab.pinch / d); grab.pinch = d; } return; }
  if (grab.stem < 0) { stage.turn((x - grab.x) * 0.006, (y - grab.y) * 0.005); grab.x = x; grab.y = y; return; } if (!grab.moved && Math.hypot(x - grab.x, y - grab.y) < 4) return; grab.moved = true; const up = e.shiftKey; if (up !== grab.up) { grab.up = up; if (look.stems[grab.stem].held) grab.from = look.stems[grab.stem].held; } const p = stage.dragTo(x + grab.dx, y + grab.dy, grab.from, up); if (!p) return; app.hold(grab.stem, p); grab.trail.push([e.timeStamp / 1000, ...look.stems[grab.stem].held]); if (grab.trail.length > 12) grab.trail.shift(); });
const finish = (e) => { touches.delete(e.pointerId); if (!grab || (grab.pinch && touches.size)) return; if (grab.stem >= 0 && grab.moved) { app.letGo(grab.stem, handSpeed(grab.trail, e.timeStamp / 1000)); } grab = null; canvas.classList.remove('is-held'); };
canvas.addEventListener('pointerup', finish); canvas.addEventListener('pointercancel', finish); canvas.addEventListener('wheel', (e) => { if (!stage || !(e.ctrlKey || document.activeElement === canvas)) return; e.preventDefault(); stage.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
const nudge = (k, d) => { const s = look.stems[look.selected]; if (!s) return; const id = SLIDERS[k][0], el = $(id); el.value = (s.move === 'path' ? toAngles(pointOf(s, engine.now(), look.song))[k] : s[k]) + d; if (k === 'az' && Math.abs(s.az + d) > 180) el.value = s.az + d - 360 * Math.sign(d); el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); };
canvas.addEventListener('keydown', (e) => { const f = { ArrowLeft: () => nudge('az', -5), ArrowRight: () => nudge('az', 5), ArrowUp: () => nudge('el', 5), ArrowDown: () => nudge('el', -5), '+': () => nudge('r', 0.1), '=': () => nudge('r', 0.1), '-': () => nudge('r', -0.1), m: () => { remember(); app.mute(look.selected); } }[e.key]; if (f && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); f(); } });
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey) { if (e.key === 'z' && !e.shiftKey && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.type === 'range' ? '' : document.activeElement?.tagName)) { e.preventDefault(); undo(); } return; } const free = !document.activeElement || document.activeElement === document.body || document.activeElement === canvas; if (!free || e.altKey) return; if (e.key === ' ') { e.preventDefault(); app.toggle(); } else if (/^[1-8]$/.test(e.key)) app.select(+e.key - 1); });
$('play').onclick = () => app.toggle(); $('record').onclick = () => app.record(); $('undo').onclick = undo; $('flat').onclick = () => { setFlat(!look.flat); say(look.flat ? 'This is the plain stereo song, without places. Press again for 3D.' : 'Back in 3D.'); }; $('enter').onclick = () => xr?.enter();
$('time').addEventListener('input', () => { finishTakes(); engine.seek(+$('time').value); }); document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => { stage?.setView(b.dataset.view); document.querySelectorAll('[data-view]').forEach((o) => press(o, o === b)); if (b.dataset.view === 'ears') say('You are between the ears now. Drag to turn your head: the sound turns with it.'); }; });
$('demo').onclick = loadDemo; $('open-tracks').onclick = () => $('file-tracks').click(); $('open-split').onclick = () => $('file-split').click(); $('file-split').onchange = (e) => { if (e.target.files[0]) split(e.target.files[0]); e.target.value = ''; };  $('file-tracks').onchange = (e) => { if (e.target.files.length) openTracks(e.target.files); e.target.value = ''; }; 
$('again').onclick = () => { if (!look.ready) return; remember(); look.stems.forEach((s) => Object.assign(s, { volume: 1, mute: false, solo: false, width: 40, path: null })); look.room = 0.25; engine.room(0.25); applyScene(look.source === 'demo' ? 'planets' : 'around'); dirty = true; keep(); say('Everything is back to the start. Undo brings your places back.'); };
async function save(kind) {
  if (!look.ready || busy) return; finishTakes(); load('Making the file'); try { const f = await engine.render(look.stems, kind, step), url = URL.createObjectURL(new Blob([f.buffer], { type: 'audio/wav' })), a = document.createElement('a'); a.href = url; a.download = `${look.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'song'}-${kind === 'five' ? '5-1' : '8d'}.wav`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); window.__studioSaved = { ...f, name: a.download }; say(`${a.download} is saved (${(f.buffer.byteLength / 1048576).toFixed(0)} MB). ${kind === 'five' ? 'Play it on a 5.1 speaker set.' : 'Listen to it with headphones.'}`); } catch (e) { say('The file could not be made. The song may be too long for this device.'); } load(null);
}
$('save-ears').onclick = () => save('ears'); $('save-five').onclick = () => save('five');
document.addEventListener('visibilitychange', () => { if (document.hidden && !renderInHeadset()) { if (engine.playing) { finishTakes(); look.recording = false; engine.sleep(); dirty = true; say('Paused while this page was hidden.'); } } }); const renderInHeadset = () => !!xr?.presenting;

// ---- every frame ----
let before = 0, slow = 0; function frame(ms) {
  const dt = Math.min(0.1, (ms - before) / 1000 || 0.016); before = ms; const t = engine.now(), head = xr?.presenting ? xr.head : stage?.look(); xr?.update(dt); engine.update(look.stems, dt, head); const any = look.stems.some((s) => s.solo);
  if (stage) stage.frame(dt, { stems: look.stems, points: look.stems.map((s) => s.held || pointOf(s, t, look.song)), levels: look.stems.map((_, i) => engine.level(i)), selected: look.selected, song: look.song, silent: look.stems.map((s) => s.mute || (any && !s.solo)) });
  if (dirty) paint(); if ((slow += dt) > 0.1) { slow = 0; if (document.activeElement !== $('time') || engine.playing) $('time').value = t; $('time').setAttribute('aria-valuetext', `${clock(t)} of ${clock(look.song)}`); text($('now'), clock(t)); const s = look.stems[look.selected]; if (s && (s.held || s.move === 'path')) showSliders(s); [...$('stems').children].forEach((li, i) => li.style.setProperty('--level', engine.level(i).toFixed(2))); }
}
async function begin() {
  const sand = await fetch('sand.bin').then((r) => { if (!r.ok) throw Error(); return r.arrayBuffer(); }).catch(() => null);
  try { if (!sand) throw Error('no sand'); stage = createStage(canvas, { sand, mobile: matchMedia('(pointer: coarse)').matches, still, onLost: () => { stage = null; document.body.classList.add('no-3d'); say('The 3D picture stopped. The sound and the sliders still work; reload to get the picture back.'); } }); stage.renderer.setAnimationLoop(frame); xr = setupXR(stage, app, { onChange: () => { $('enter').hidden = !xr?.supported; text($('enter'), xr?.presenting ? 'Leave VR' : 'Enter VR'); } }); } catch (e) { stage = null; document.body.classList.add('no-3d'); say('This browser cannot draw the 3D picture. The sound and the sliders still work.'); }
  const spare = (ms) => { if (!stage) frame(ms); requestAnimationFrame(spare); }; requestAnimationFrame(spare); await loadDemo();
}
// ---- without internet ----
let saving = null; const offText = (t, button) => { text($('off-says'), t); $('off-save').hidden = !button; if (button) text($('off-save'), button); };
const offAsk = (t = '') => offText(t || 'Song, splitter and Studio room, to use without internet.', `Save for offline · ${SIZE} MB`), offDone = () => offText('Saved on this device. The studio and the splitter work without internet.');
$('off-save').onclick = async () => {
  if (saving) return saving.abort(); saving = new AbortController(); offText('Saving 0%. Keep this page open.', 'Stop saving');
  try { await saveAll((k) => offText(`Saving ${Math.floor(k * 100)}%. Keep this page open.`, 'Stop saving'), saving.signal); offDone(); }
  catch (e) { offAsk(e.name === 'AbortError' ? 'Stopped. Press again to go on from here.' : e.name === 'QuotaExceededError' ? 'There is not enough free space on this device.' : `It did not finish. ${e instanceof TypeError ? 'Check your connection and press again.' : e.message + ' Press again to go on.'}`); } saving = null;
};
const offline = async () => { if (!possible) return; $('off').hidden = false; offAsk(); if (await isSaved()) return offDone(); if (navigator.onLine) await keepSongs(); };
window.__studio = { look, engine, app, get stage() { return stage; }, get xr() { return xr; }, toPoint, openTracks, split }; begin().then(offline).catch(() => {});
