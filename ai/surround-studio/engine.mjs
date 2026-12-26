// The sound. Each stem is played from a point (a stereo stem from two points side by side) and the browser's own head
// model turns that into what each ear would hear. The same graph plays live and renders the file you save.
import { pointOf } from './moves.mjs';
import { speakerGains, wavFile } from './files.mjs';
const RATE = 44100, STEP = 1 / 50;

function roomSound(ctx, seed) {                                              // a made-up room: noise that fades and gets duller
  const n = Math.round(ctx.sampleRate * 1.9), b = ctx.createBuffer(2, n, ctx.sampleRate); let s = seed;
  for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); let low = 0; for (let i = Math.round((0.011 + c * 0.0017) * ctx.sampleRate); i < n; i++) { s = (s * 16807) % 2147483647; const t = i / ctx.sampleRate, k = 0.55 * Math.exp(-1.7 * t) + 0.05; low += (s / 1073741823.5 - 1 - low) * k; x[i] = low * Math.exp(-3.6 * t); } }
  return b;
}
// The two (or one) points a stem plays from. Width is the angle between left and right, seen from the listener.
export function earPoints(stem, p, stereo) {
  if (!stereo) return [p]; const flat = Math.hypot(p[0], p[2]) || 1, r = Math.hypot(...p), half = r * Math.sin((stem.width ?? 40) * Math.PI / 360), side = flat < 0.05 * r ? [1, 0, 0] : [-p[2] / flat, 0, p[0] / flat];
  return [-1, 1].map((k) => [p[0] + side[0] * half * k, p[1], p[2] + side[2] * half * k]);
}
const setPoint = (n, p) => { if (n.positionX) { n.positionX.value = p[0]; n.positionY.value = p[1]; n.positionZ.value = p[2]; } else n.setPosition(...p); };
export const heard = (stem, stems) => (stem.mute || (stems.some((s) => s.solo) && !stem.solo) ? 0 : stem.volume);

function output(ctx, room, wet = 1) {
  const mix = ctx.createGain(), space = ctx.createGain(), flat = ctx.createGain(), send = ctx.createGain(), echo = ctx.createConvolver(), back = ctx.createGain(), guard = ctx.createDynamicsCompressor();
  mix.gain.value = 0.95; echo.buffer = roomSound(ctx, 11); back.gain.value = room * wet; guard.threshold.value = -2; guard.knee.value = 0; guard.ratio.value = 20; guard.attack.value = 0.002; guard.release.value = 0.12;
  space.connect(mix); flat.gain.value = 0; flat.connect(guard); send.connect(echo).connect(back).connect(mix).connect(guard).connect(ctx.destination); return { mix, space, flat, send, back };
}
function stemNodes(ctx, out, stereo) {
  const volume = ctx.createGain(), points = [], split = stereo ? ctx.createChannelSplitter(2) : null; if (split) volume.connect(split);
  for (let k = 0; k < (stereo ? 2 : 1); k++) { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1; p.rolloffFactor = 1; if (split) split.connect(p, k); else volume.connect(p); p.connect(out.space); points.push(p); }
  volume.connect(out.send); volume.connect(out.flat); return { volume, points };
}

export function createEngine() {
  let ctx = null, out = null, nodes = [], sources = [], buffers = [], startAt = 0, at = 0, playing = false, song = 1, room = 0.25; const ear = { x: 0 };
  const api = { get ctx() { return ctx; }, get playing() { return playing; }, get song() { return song; } };
  function wake() { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); out = output(ctx, room); wire(); } return ctx.state === 'running' ? Promise.resolve() : ctx.resume(); }
  function wire() { nodes.forEach((n) => { n.volume.disconnect(); n.points.forEach((p) => p.disconnect()); }); nodes = ctx ? buffers.map((b) => { const n = stemNodes(ctx, out, b.numberOfChannels > 1), m = ctx.createAnalyser(); m.fftSize = 1024; n.volume.connect(m); return { ...n, meter: m, wave: new Float32Array(1024), level: 0 }; }) : []; }
  const stopSources = () => { sources.forEach((s) => { try { s.stop(); } catch (e) { /* already stopped */ } s.disconnect(); }); sources = []; };
  api.now = () => (playing ? (((ctx.currentTime - startAt) % song) + song) % song : at);
  api.load = (list, seconds) => { api.pause(); buffers = list; song = seconds; at = 0; wire(); };
  api.play = async (stems) => { await wake(); if (playing) return; api.update(stems, 0); begin(); };
  function begin() { stopSources(); const when = ctx.currentTime + 0.06; startAt = when - at; sources = buffers.map((b, i) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0; s.loopEnd = Math.min(song, b.duration); s.connect(nodes[i].volume); s.start(when, at % s.loopEnd); return s; }); playing = true; }
  api.pause = () => { if (playing) { at = api.now(); playing = false; stopSources(); } };
  api.seek = (t) => { at = Math.min(song - 0.01, Math.max(0, t)); if (playing) begin(); };
  api.room = (v) => { room = v; if (out) out.back.gain.setTargetAtTime(v, ctx.currentTime, 0.05); };
  // "flat" plays the plain stereo song, to compare with.
  api.flat = (on) => { if (!out) return; const t = ctx.currentTime; out.space.gain.setTargetAtTime(on ? 0 : 1, t, 0.03); out.back.gain.setTargetAtTime(on ? 0 : room, t, 0.03); out.flat.gain.setTargetAtTime(on ? 0.62 : 0, t, 0.03); };
  // "head" is where the listener is and looks, in the headset; without one they sit at 0, 0, 0 facing forward.
  api.update = (stems, dt, head) => {
    if (!ctx) return; const t = api.now(), now = ctx.currentTime;
    nodes.forEach((n, i) => { const s = stems[i]; if (!s) return; const p = s.held || pointOf(s, t, song); earPoints(s, p, n.points.length > 1).forEach((q, k) => setPoint(n.points[k], q)); const g = heard(s, stems); if (n.want !== g) { n.want = g; n.volume.gain.setTargetAtTime(g, now, 0.02); }
      n.meter.getFloatTimeDomainData(n.wave); let e = 0; for (let j = 0; j < 1024; j++) e += n.wave[j] * n.wave[j]; const db = 10 * Math.log10(e / 1024 + 1e-9), want = playing ? Math.min(1, Math.max(0, (db + 48) / 34)) : 0; n.level += (want - n.level) * Math.min(1, dt * (want > n.level ? 22 : 7)); });
    const l = ctx.listener, h = head || { p: [0, 0, 0], f: [0, 0, -1], u: [0, 1, 0] }; if (l.forwardX) { [l.positionX.value, l.positionY.value, l.positionZ.value] = h.p; [l.forwardX.value, l.forwardY.value, l.forwardZ.value] = h.f; [l.upX.value, l.upY.value, l.upZ.value] = h.u; } else { l.setPosition(...h.p); l.setOrientation(...h.f, ...h.u); } ear.x = h.f[0];
  };
  api.level = (i) => nodes[i]?.level || 0;
  api.sleep = () => { api.pause(); if (ctx && ctx.state === 'running') ctx.suspend(); };
  api.stats = () => ({ state: ctx ? ctx.state : 'none', playing, t: api.now(), song, stems: buffers.length, points: nodes.map((n) => n.points.map((p) => [p.positionX.value, p.positionY.value, p.positionZ.value].map((v) => +v.toFixed(3)))), gains: nodes.map((n) => n.want), levels: nodes.map((n) => +n.level.toFixed(2)), ear: ear.x });
  api.decode = (bytes) => new OfflineAudioContext(2, 1, RATE).decodeAudioData(bytes);
  api.render = (stems, kind, onStep) => render({ buffers, stems, song, room, kind, onStep });
  return api;
}

// Saving: "ears" is two channels for headphones; "five" is six channels for a 5.1 speaker set.
export async function render({ buffers, stems, song, room, kind = 'ears', onStep = () => {}, tail = 1.6 }) {
  const five = kind === 'five', seconds = song + tail, ctx = new OfflineAudioContext(five ? 6 : 2, Math.ceil(seconds * RATE), RATE), count = Math.ceil(song / STEP) + 1, moving = (s) => s.move !== 'still';
  const track = (s) => Array.from({ length: moving(s) ? count : 1 }, (_, i) => pointOf(s, Math.min(song, i * STEP), song)), drive = (param, values) => { if (values.length === 1) param.value = values[0]; else param.setValueCurveAtTime(Float32Array.from(values), 0, song); };
  const start = (b, to) => { const s = ctx.createBufferSource(); s.buffer = b; s.connect(to); s.start(0, 0, song); };
  if (!five) {
    const out = output(ctx, room);
    stems.forEach((s, i) => { const g = heard(s, stems); if (!g) return; const b = buffers[i], n = stemNodes(ctx, out, b.numberOfChannels > 1), line = track(s).map((p) => earPoints(s, p, n.points.length > 1)); n.volume.gain.value = g;
      n.points.forEach((p, k) => { if (p.positionX) ['positionX', 'positionY', 'positionZ'].forEach((a, j) => drive(p[a], line.map((q) => q[k][j]))); else p.setPosition(...line[0][k]); }); start(b, n.volume); });
  } else {
    ctx.destination.channelCount = 6; ctx.destination.channelInterpretation = 'discrete'; const join = ctx.createChannelMerger(6); join.connect(ctx.destination);
    const echo = [[0, 1, 11], [4, 5, 29]].map(([l, r, seed]) => { const c = ctx.createConvolver(), g = ctx.createGain(), sp = ctx.createChannelSplitter(2); c.buffer = roomSound(ctx, seed); g.gain.value = room * 0.7; c.connect(g).connect(sp); sp.connect(join, 0, l); sp.connect(join, 1, r); return c; });
    stems.forEach((s, i) => { const g = heard(s, stems); if (!g) return; const b = buffers[i], stereo = b.numberOfChannels > 1, volume = ctx.createGain(), split = ctx.createChannelSplitter(2), line = track(s).map((p) => earPoints(s, p, stereo).map(speakerGains)); volume.gain.value = g * 0.95; volume.connect(split); echo.forEach((c) => volume.connect(c));
      for (let k = 0; k < (stereo ? 2 : 1); k++) for (const c of [0, 1, 2, 4, 5]) { const n = ctx.createGain(); drive(n.gain, line.map((q) => q[k][c])); split.connect(n, k); n.connect(join, 0, c); } start(b, volume); });
  }
  if (ctx.suspend) for (let k = 1; k < 20; k++) ctx.suspend(seconds * k / 20).then(() => { onStep(k / 20); ctx.resume(); }).catch(() => {});
  const done = await ctx.startRendering(); onStep(1); return { ...wavFile(Array.from({ length: done.numberOfChannels }, (_, c) => done.getChannelData(c)), RATE), channels: done.numberOfChannels, seconds };
}
