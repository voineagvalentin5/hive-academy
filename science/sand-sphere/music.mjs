// Sand Sphere: color and music. Hears a demo, a file or the microphone, finds the strongest pitch and picks a shape for it.
// Nothing is uploaded or recorded, and the microphone is never played back.
import { createMusicMapper, setSensitivity, stepMusicMapper, detectPitch, peakFrequency, rms, bandEnergy, lowEnergy, renderDemoBuffer, DEMO_BPM, DEMO_SECONDS } from './sand-audio.mjs';
import { nearestNote, presetById } from './sand-core.mjs';

const $ = (id) => document.getElementById(id);
const QUIET = 'Not listening. Files and the microphone stay on this device. Nothing is uploaded or recorded.';

export function createMusic({ onPattern, still = false }) {
  const hold = still ? 3.4 : 2.6, m = { mapper: createMusicMapper({ holdSeconds: hold }), ctx: null, gain: null, ears: null, source: null, buffer: null, demo: null, stream: null, mic: null, kind: 'none', playing: false, asleep: false, from: 0, began: 0, volume: 0.06, test: null, last: 'cloud', ask: 0, lastDemoKick: -1 };

  function context() {
    if (m.ctx) return m.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return null;
    m.ctx = new Ctx(); m.gain = m.ctx.createGain(); m.gain.gain.value = m.volume; m.gain.connect(m.ctx.destination);
    m.ears = m.ctx.createAnalyser(); m.ears.fftSize = 2048; m.ears.smoothingTimeConstant = 0.15; // the analyser never reaches the speakers
    m.wave = new Float32Array(2048); m.bins = new Float32Array(1024);
    return m.ctx;
  }
  const say = (text, live = false) => { $('listen-state').textContent = text; $('listen-state').classList.toggle('is-live', live); };
  function sync() { $('music-play').disabled = m.playing || m.kind === 'none'; $('music-pause').disabled = !m.playing; $('music-stop').disabled = m.kind === 'none'; }

  function dropSource() { if (!m.source) return; m.source.onended = null; try { m.source.stop(); } catch { /* already stopped */ } m.source.disconnect(); m.source = null; }
  function dropMic() { m.ask++; if (m.mic) { m.mic.disconnect(); m.mic = null; } if (m.stream) { for (const t of m.stream.getTracks()) t.stop(); m.stream = null; } }

  function playBuffer(kind, from = 0) {
    const ctx = context(); if (!ctx) return; dropMic(); dropSource(); ctx.resume();
    const s = ctx.createBufferSource(); s.buffer = kind === 'demo' ? m.demo : m.buffer; s.loop = kind === 'demo'; s.connect(m.gain); s.connect(m.ears);
    s.onended = () => { if (m.source === s) stop(); };
    s.start(0, from % s.buffer.duration); m.source = s; m.from = from; m.began = ctx.currentTime; m.kind = kind; m.playing = true; m.lastDemoKick = -1;
    say(kind === 'demo' ? 'Playing the built-in demo.' : 'Playing your file. It stays on this device.'); sync();
  }
  function playDemo() {
    const ctx = context(); if (!ctx) { say('This browser cannot play sound.'); return; }
    if (!m.demo) { const d = renderDemoBuffer(ctx.sampleRate); m.demo = ctx.createBuffer(1, d.length, ctx.sampleRate); m.demo.getChannelData(0).set(d); }
    playBuffer('demo');
  }
  async function playFile(file) {
    const ctx = context(); if (!ctx || !file) return; say('Reading your file…');
    try { m.buffer = await ctx.decodeAudioData(await file.arrayBuffer()); playBuffer('file'); } catch { say('That file could not be read as music.'); }
  }
  async function listen() {
    const ctx = context();
    if (!ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say('This browser cannot open a microphone. The demo and a music file still work.'); return; }
    dropSource(); dropMic(); m.playing = false; ctx.resume(); const ask = m.ask; say('Asking for the microphone…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
      if (ask !== m.ask || m.asleep) { for (const t of stream.getTracks()) t.stop(); return; }
      m.stream = stream; m.mic = ctx.createMediaStreamSource(stream); m.mic.connect(m.ears); m.kind = 'mic'; m.playing = true; say('Listening. Your sound stays on this device and is not played back.', true);
    } catch { if (ask !== m.ask) return; m.kind = 'none'; say('The microphone stayed off. The demo and a music file still work.'); }
    sync();
  }
  function pause() {
    if (!m.playing) return; m.playing = false;
    if (m.kind === 'mic') { dropMic(); say('Paused. The microphone is off. Press Play to listen again.'); }
    else { m.from += m.ctx.currentTime - m.began; dropSource(); say('Paused.'); }
    sync();
  }
  function resume() { if (m.playing) return; if (m.kind === 'mic') listen(); else if (m.kind !== 'none') playBuffer(m.kind, m.from); }
  function stop() {
    dropSource(); dropMic(); m.playing = false; m.kind = 'none'; m.test = null; m.from = 0;
    m.mapper = createMusicMapper({ holdSeconds: hold, sensitivity: Number($('music-sensitivity').value) || 1 }); m.last = 'cloud'; onPattern('cloud');
    say(QUIET); $('music-map-read').textContent = 'Waiting for a sound.'; sync();
  }

  // The page is hidden or the sphere is out of sight: hush, and never leave a microphone open.
  function sleep() {
    if (m.asleep) return; m.asleep = true;
    if (m.kind === 'mic' && (m.playing || m.stream)) { m.playing = false; dropMic(); say('The microphone was turned off because the sphere was out of sight. Press Play to listen again.'); sync(); }
    else if (m.playing && m.ctx) m.ctx.suspend();
  }
  function wake() { if (!m.asleep) return; m.asleep = false; if (m.playing && m.ctx) m.ctx.resume(); }

  function hear() {
    if (m.test) return m.test;
    if (!m.playing || !m.ears) return null;
    m.ears.getFloatTimeDomainData(m.wave); m.ears.getFloatFrequencyData(m.bins); const rate = m.ctx.sampleRate;
    // Drums sit in the low band. Pitch is read above them, so a kick does not steal the note.
    const bass = Math.max(bandEnergy(m.bins, rate, 2048, 40, 180), lowEnergy(m.wave, rate, 180));
    return { pitchHz: peakFrequency(m.bins, rate, 2048, { minHz: 180, maxHz: 4200 }) || detectPitch(m.wave, rate, { minHz: 180, maxHz: 4200 }), energy: rms(m.wave), bass };
  }
  function playTime() {
    if (!m.playing || !m.ctx || m.kind === 'mic' || m.kind === 'none') return 0;
    const raw = m.from + (m.ctx.state === 'running' ? m.ctx.currentTime - m.began : 0);
    const span = m.kind === 'demo' ? DEMO_SECONDS : (m.buffer ? m.buffer.duration : 0);
    return span > 0 ? ((raw % span) + span) % span : 0;
  }
  function demoKick() {
    if (m.kind !== 'demo' || !m.playing) return 0;
    const index = Math.floor(playTime() / (60 / DEMO_BPM));
    if (index === m.lastDemoKick) return 0;
    m.lastDemoKick = index;
    return index % 2 === 0 ? 1 : 0.55;
  }
  function update(dt) {
    const heard = hear();
    if (heard) {
      stepMusicMapper(m.mapper, heard, dt); const id = m.mapper.patternId;
      if (id !== m.last) { m.last = id; onPattern(id); }
      $('music-map-read').textContent = m.mapper.pitchHz > 0 && id !== 'cloud' ? `Heard about ${Math.round(m.mapper.pitchHz)} Hz (${nearestNote(m.mapper.pitchHz).name}). Showing: ${presetById(id).name}.` : 'Listening for a clear pitch.';
    }
    m.mapper.demoKick = demoKick(); m.mapper.kind = m.kind; m.mapper.time = playTime();
    return m.mapper;
  }

  $('music-demo').addEventListener('click', playDemo);
  $('music-file-btn').addEventListener('click', () => $('music-file').click());
  $('music-file').addEventListener('change', () => { playFile($('music-file').files[0]); $('music-file').value = ''; });
  $('music-mic').addEventListener('click', listen);
  $('music-play').addEventListener('click', resume);
  $('music-pause').addEventListener('click', pause);
  $('music-stop').addEventListener('click', stop);
  $('music-volume').addEventListener('input', () => { m.volume = Number($('music-volume').value); $('music-volume-out').textContent = m.volume === 0 ? 'Off' : m.volume < 0.05 ? 'Low' : m.volume < 0.12 ? 'Medium' : 'Louder'; if (m.gain) m.gain.gain.setTargetAtTime(m.volume, m.ctx.currentTime, 0.03); });
  $('music-sensitivity').addEventListener('input', () => { const v = Number($('music-sensitivity').value); $('music-sensitivity-out').textContent = v.toFixed(1); setSensitivity(m.mapper, v); });
  sync();

  return {
    update, sleep, wake, stop,
    test(sample) { m.test = sample; },
    snapshot: () => ({ kind: m.kind, playing: m.playing, asleep: m.asleep, micLive: !!(m.stream && m.stream.getTracks().some((t) => t.readyState === 'live')), sound: m.ctx ? m.ctx.state : 'none', patternId: m.mapper.patternId, pitchHz: m.mapper.pitchHz, energy: m.mapper.energy, glow: m.mapper.glow, beat: m.mapper.beat, bass: m.mapper.bass, time: m.mapper.time || 0, demoKick: m.mapper.demoKick || 0 })
  };
}
