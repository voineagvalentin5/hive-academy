// Music-mode mapping for the Sand Sphere. No DOM and no network.
// The browser measures pitch, loudness, bass and beats. This module turns
// those measurements into a sphere pattern, a held drive, and a safe glow.

import { modeFrequency, nearestNote, presetById } from './sand-core.mjs';

// The sphere's ringing pitches and the shapes each one can hold. Where a pitch holds more than one, the lab takes turns.
export const MUSIC_PATTERNS = Object.freeze([
  { freqHz: modeFrequency(1, 1), shapes: ['ball'] },
  { freqHz: modeFrequency(2, 1), shapes: ['rings', 'square'] },
  { freqHz: modeFrequency(3, 1), shapes: ['cube', 'hexagon', 'shell'] },
  { freqHz: modeFrequency(4, 1), shapes: ['squares'] },
  { freqHz: modeFrequency(6, 1), shapes: ['sixty'] }
]);

export function foldPitch(freqHz, low = 450, high = 2100) {
  if (!(freqHz > 0) || !Number.isFinite(freqHz)) return 0;
  let hz = freqHz;
  while (hz < low) hz *= 2;
  while (hz > high) hz /= 2;
  return hz;
}

export function nearestPattern(freqHz) {
  const folded = foldPitch(freqHz);
  if (!(folded > 0)) return null;
  let family = 0;
  for (let i = 1; i < MUSIC_PATTERNS.length; i++) if (Math.abs(Math.log2(folded / MUSIC_PATTERNS[i].freqHz)) < Math.abs(Math.log2(folded / MUSIC_PATTERNS[family].freqHz))) family = i;
  return { family, freqHz: MUSIC_PATTERNS[family].freqHz, shapes: MUSIC_PATTERNS[family].shapes, foldedHz: folded, heardNote: nearestNote(freqHz).name };
}

export function rms(samples) {
  if (!samples || !samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

export function peakFrequency(freqDb, sampleRate, fftSize, { minHz = 70, maxHz = 5200 } = {}) {
  if (!freqDb || !freqDb.length || !(sampleRate > 0) || !(fftSize > 0)) return 0;
  const binHz = sampleRate / fftSize;
  let best = 1;
  let bestDb = -Infinity;
  for (let i = 1; i < freqDb.length - 1; i++) {
    const hz = i * binHz;
    if (hz < minHz || hz > maxHz) continue;
    const db = freqDb[i];
    if (db > bestDb) {
      bestDb = db;
      best = i;
    }
  }
  if (!(bestDb > -72)) return 0;
  const left = freqDb[best - 1];
  const right = freqDb[best + 1];
  const denom = left - 2 * freqDb[best] + right;
  const shift = Number.isFinite(denom) && Math.abs(denom) > 1e-6 ? 0.5 * (left - right) / denom : 0;
  return (best + Math.max(-0.5, Math.min(0.5, shift))) * binHz;
}

// Time-domain low band, so a short kick still registers when the spectrum is smeared.
export function lowEnergy(samples, sampleRate, cutoff = 180) {
  if (!samples || !samples.length || !(sampleRate > 0)) return 0;
  const dt = 1 / sampleRate, rc = 1 / (2 * Math.PI * cutoff), a = dt / (rc + dt);
  let y = 0, sum = 0;
  for (let i = 0; i < samples.length; i++) { y += a * (samples[i] - y); sum += y * y; }
  return Math.sqrt(sum / samples.length);
}

export function bandEnergy(freqDb, sampleRate, fftSize, lowHz, highHz) {
  if (!freqDb || !freqDb.length || !(sampleRate > 0) || !(fftSize > 0)) return 0;
  const binHz = sampleRate / fftSize;
  let sum = 0;
  let count = 0;
  for (let i = 1; i < freqDb.length; i++) {
    const hz = i * binHz;
    if (hz < lowHz || hz > highHz) continue;
    const db = freqDb[i];
    if (!Number.isFinite(db)) continue;
    const amp = 10 ** (db / 20);
    sum += amp * amp;
    count++;
  }
  return count ? Math.sqrt(sum / count) : 0;
}

// Autocorrelation pitch. Returns 0 when the sound is too quiet or unclear.
export function detectPitch(samples, sampleRate, { minHz = 70, maxHz = 5200, minRms = 0.004 } = {}) {
  if (!samples || samples.length < 32 || !(sampleRate > 0)) return 0;
  if (rms(samples) < minRms) return 0;
  const n = samples.length;
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(n - 2, Math.floor(sampleRate / minHz));
  let bestLag = 0;
  let bestCorr = 0;
  let prev = 0;
  let rising = false;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    let normA = 0;
    let normB = 0;
    const last = n - lag;
    for (let i = 0; i < last; i++) {
      const a = samples[i];
      const b = samples[i + lag];
      corr += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB) || 1;
    const value = corr / denom;
    if (value > prev) rising = true;
    else if (rising && prev > bestCorr && prev > 0.55) {
      bestCorr = prev;
      bestLag = lag - 1;
      rising = false;
    }
    prev = value;
  }
  if (!bestLag) return 0;
  return sampleRate / bestLag;
}

export function smoothToward(current, target, dt, tau) {
  if (!(tau > 0) || !(dt > 0)) return target;
  const alpha = 1 - Math.exp(-dt / tau);
  return current + (target - current) * alpha;
}

export function createMusicMapper({ holdSeconds = 1.8, sensitivity = 1 } = {}) {
  return {
    holdSeconds,
    sensitivity,
    patternId: 'cloud',
    family: -1,
    candidate: -1,
    turns: MUSIC_PATTERNS.map(() => 0),
    candidateAge: 0,
    heldFor: 0,
    pitchHz: 0,
    energy: 0,
    bass: 0,
    glow: 0.35,
    beat: 0,
    bassFloor: 0.02,
    sinceBeat: 1
  };
}

export function setSensitivity(mapper, sensitivity) {
  mapper.sensitivity = Math.max(0.25, Math.min(2.5, sensitivity));
  return mapper;
}

// One analysis frame. `sample` is already measured: pitch, loudness, bass.
// Pattern changes wait until a pitch has held, and a pattern stays long
// enough for sand to gather. Glow follows energy slowly and never strobes.
export function stepMusicMapper(mapper, sample, dt) {
  const step = Math.max(0, dt || 0);
  const gain = mapper.sensitivity;
  const energy = Math.max(0, Math.min(1, (sample.energy || 0) * gain * 4));
  const bass = Math.max(0, Math.min(1, (sample.bass || 0) * gain * 5));
  const pitchHz = sample.pitchHz > 0 && energy > 0.04 ? sample.pitchHz : 0;
  mapper.energy = smoothToward(mapper.energy, energy, step, 0.18);
  mapper.bass = smoothToward(mapper.bass, bass, step, 0.045);
  mapper.pitchHz = pitchHz ? smoothToward(mapper.pitchHz || pitchHz, pitchHz, step, 0.16) : smoothToward(mapper.pitchHz, 0, step, 0.25);
  mapper.sinceBeat += step;

  mapper.bassFloor = smoothToward(mapper.bassFloor, mapper.bass, step, 0.6);
  const onset = mapper.bass > mapper.bassFloor * 1.16 + 0.008 && mapper.sinceBeat > 0.28;
  if (onset) {
    mapper.beat = 1;
    mapper.sinceBeat = 0;
  } else {
    mapper.beat = Math.max(0, mapper.beat - step * 2.4);
  }

  const quiet = mapper.energy < 0.045;
  let wanted = quiet ? -1 : mapper.family;
  if (!quiet && mapper.pitchHz > 0) wanted = nearestPattern(mapper.pitchHz).family;
  else if (!quiet && mapper.family < 0) wanted = 1;

  if (wanted !== mapper.candidate) {
    mapper.candidate = wanted;
    mapper.candidateAge = 0;
  } else {
    mapper.candidateAge += step;
  }

  mapper.heldFor += step;
  const ready = mapper.candidateAge >= (quiet ? 0.35 : 0.28);
  const heldLongEnough = mapper.heldFor >= mapper.holdSeconds || mapper.family < 0 || quiet;
  if (ready && heldLongEnough && mapper.candidate !== mapper.family) {
    mapper.family = mapper.candidate;
    mapper.heldFor = 0;
    if (mapper.family < 0) mapper.patternId = 'cloud';
    else {
      const { shapes } = MUSIC_PATTERNS[mapper.family];
      mapper.patternId = shapes[mapper.turns[mapper.family]++ % shapes.length];
    }
  }

  // A beat may flash, then the glow settles. It does not strobe: the next beat waits at least 0.28 s.
  if (mapper.beat > 0.85) mapper.glow = Math.min(1, mapper.glow + 0.16);
  const glowTarget = 0.42 + mapper.energy * 0.28;
  mapper.glow = smoothToward(mapper.glow, glowTarget, step, 0.16);
  mapper.glow = Math.max(0.36, Math.min(1, mapper.glow));
  return mapper;
}

// Original demo, generated in the page. A short tune with chords and a soft
// drum groove. Each phrase holds one ringing pitch long enough for the sand
// to gather, then the next phrase moves to another shape. 24 s, and it loops.
export const DEMO_BPM = 100;
export const DEMO_SECONDS = 24;
const phrase = (at, dur, id) => { const p = presetById(id); return { at, dur, freqHz: modeFrequency(p.l, p.n), name: id }; };
export const DEMO_SCORE = Object.freeze([
  phrase(0, 4, 'ball'),
  phrase(4, 4, 'rings'),
  phrase(8, 4, 'cube'),
  phrase(12, 4, 'squares'),
  phrase(16, 4, 'sixty'),
  phrase(20, 4, 'hexagon')
]);

export function demoDuration() {
  return DEMO_SECONDS;
}

export function demoFreqAt(time) {
  const t = ((time % DEMO_SECONDS) + DEMO_SECONDS) % DEMO_SECONDS;
  for (const item of DEMO_SCORE) {
    if (t >= item.at && t < item.at + item.dur) return item.freqHz;
  }
  return 0;
}

function env(phase, attack, release) {
  if (phase < 0 || phase > 1) return 0;
  if (phase < attack) return phase / attack;
  return Math.max(0, 1 - (phase - attack) / release);
}

function voice(freq, time, amp) {
  if (!(freq > 0) || !(amp > 0)) return 0;
  const w = 2 * Math.PI * freq * time;
  const warm = Math.sin(w) + 0.28 * Math.sin(2 * w) + 0.1 * Math.sin(3 * w) + 0.04 * Math.sin(4 * w);
  return warm * amp;
}

function noise(time) {
  const x = Math.sin(time * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export function renderDemoSample(time) {
  const t = ((time % DEMO_SECONDS) + DEMO_SECONDS) % DEMO_SECONDS;
  const beat = 60 / DEMO_BPM;
  const beatIndex = Math.floor(t / beat);
  const phase = (t / beat) % 1;
  const beatTime = phase * beat;
  const eighth = (t / (beat / 2)) % 1;
  const freq = demoFreqAt(t);
  const step = Math.floor((t % 4) / 0.5);
  // A short tune above the held phrase pitch. The phrase pitch stays the strongest peak, so the sand still follows the shape.
  const motif = [1.5, 1.667, 1.875, 2, 1.875, 1.667, 1.498, 1.333];
  const melodyHz = freq * motif[step % motif.length];
  const notePhase = (t % 0.5) / 0.5;
  const chordTurn = Math.floor((t % 4) / 2);
  const third = chordTurn ? 1.26 : 1.189;
  const fifth = 1.498;
  // The ringing pitch stays the loudest sustained note, so the shape follows the phrase.
  const drone = voice(freq, t, 0.11);
  const melody = voice(melodyHz, t, 0.078 * env(notePhase, 0.06, 0.72));
  const chord = voice(freq * third, t, 0.05) + voice(freq * fifth, t, 0.046) + voice(freq * 0.5, t, 0.034);
  const bass = voice(Math.max(82, freq * 0.25), t, 0.03 * env(phase, 0.04, 0.7));
  // Kick pitch is integrated from the start of each beat. Using absolute song time made later kicks sweep out of the low band.
  const kickCycles = 46 * beatTime + (84 / 30) * (1 - Math.exp(-beatTime * 30));
  const kick = Math.sin(2 * Math.PI * kickCycles) * Math.exp(-beatTime * 16) * (beatIndex % 2 === 0 ? 0.46 : 0.28);
  const hat = noise(t) * Math.exp(-eighth * 26) * 0.022;
  const snare = beatIndex % 2 === 1 ? (noise(t + 0.17) * 0.055 + Math.sin(2 * Math.PI * 186 * beatTime) * 0.028) * Math.exp(-beatTime * 22) : 0;
  return drone + melody + chord + bass + kick + hat + snare;
}

export function renderDemoBuffer(sampleRate) {
  const n = Math.max(1, Math.floor(DEMO_SECONDS * sampleRate));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.max(-0.9, Math.min(0.9, renderDemoSample(i / sampleRate)));
  const fade = Math.min(Math.floor(sampleRate * 0.12), Math.floor(n / 8));
  for (let i = 0; i < fade; i++) {
    const k = (i + 1) / fade;
    out[n - fade + i] = out[n - fade + i] * (1 - k) + out[i] * k;
  }
  out[n - 1] = out[0];
  return out;
}

export function synthTone(freqHz, sampleRate, seconds, amplitude = 0.2) {
  const n = Math.max(1, Math.floor(sampleRate * seconds));
  const out = new Float32Array(n);
  if (!(freqHz > 0)) return out;
  for (let i = 0; i < n; i++) out[i] = Math.sin(2 * Math.PI * freqHz * i / sampleRate) * amplitude;
  return out;
}

export function synthBeatTrain(sampleRate, seconds, bpm = 96) {
  const n = Math.max(1, Math.floor(sampleRate * seconds));
  const out = new Float32Array(n);
  const period = 60 / bpm;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const phase = t % period;
    const env = Math.exp(-phase * 18);
    out[i] = Math.sin(2 * Math.PI * 90 * t) * env * 0.7;
  }
  return out;
}
