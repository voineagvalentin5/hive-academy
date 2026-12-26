import assert from 'node:assert/strict';
import {
  foldPitch,
  nearestPattern,
  detectPitch,
  peakFrequency,
  rms,
  createMusicMapper,
  stepMusicMapper,
  synthTone,
  synthBeatTrain,
  demoDuration,
  demoFreqAt,
  renderDemoSample,
  DEMO_SCORE
} from './sand-audio.mjs';
import { modeFrequency } from './sand-core.mjs';

const sampleRate = 22050;

const silence = new Float32Array(2048);
assert.equal(rms(silence), 0);
assert.equal(detectPitch(silence, sampleRate), 0);

const tone = synthTone(440, sampleRate, 2048 / sampleRate, 0.25);
const heard = detectPitch(tone, sampleRate);
assert.ok(Math.abs(heard - 440) < 12, `steady tone should read near 440 Hz, got ${heard}`);

function spectrumOf(samples, rate) {
  const fftSize = 2048;
  const bins = new Float32Array(fftSize / 2);
  for (let k = 1; k < bins.length; k++) {
    let re = 0, im = 0;
    for (let i = 0; i < fftSize; i++) {
      const s = samples[i] || 0;
      const ang = 2 * Math.PI * k * i / fftSize;
      re += s * Math.cos(ang);
      im -= s * Math.sin(ang);
    }
    bins[k] = 20 * Math.log10(Math.hypot(re, im) / fftSize + 1e-12);
  }
  return bins;
}
const shellTone = synthTone(1115, sampleRate, 2048 / sampleRate, 0.25);
const shellPeak = peakFrequency(spectrumOf(shellTone, sampleRate), sampleRate, 2048);
assert.ok(Math.abs(shellPeak - 1115) < 25, `shell peak should read near 1115 Hz, got ${shellPeak}`);
const cubePeak = peakFrequency(spectrumOf(synthTone(3047, sampleRate, 2048 / sampleRate, 0.25), sampleRate), sampleRate, 2048);
assert.ok(Math.abs(cubePeak - 3047) < 40, `cube peak should read near 3047 Hz, got ${cubePeak}`);

const high = synthTone(880, sampleRate, 2048 / sampleRate, 0.25);
const heardHigh = detectPitch(high, sampleRate);
assert.ok(Math.abs(heardHigh - 880) < 20, `pitch change should read near 880 Hz, got ${heardHigh}`);

assert.ok(Math.abs(foldPitch(220) - 880) < 1e-6);
assert.ok(Math.abs(foldPitch(8800) - 1100) < 1e-6);

for (const [l, n, id] of [[1, 1, 'ball'], [2, 1, 'square'], [3, 1, 'cube'], [4, 1, 'squares'], [6, 1, 'sixty']]) assert.ok(nearestPattern(modeFrequency(l, n)).shapes.includes(id), id);
assert.equal(nearestPattern(220).family, nearestPattern(440).family, 'octaves share a shape');

const mapper = createMusicMapper({ holdSeconds: 1.2 });
for (let i = 0; i < 20; i++) stepMusicMapper(mapper, { pitchHz: 0, energy: 0, bass: 0 }, 0.05);
assert.equal(mapper.patternId, 'cloud', 'silence stays a cloud');
assert.ok(mapper.glow < 0.45);

let glowMin = mapper.glow;
let glowMax = mapper.glow;
for (let i = 0; i < 40; i++) {
  stepMusicMapper(mapper, { pitchHz: modeFrequency(0, 1), energy: 0.2, bass: 0.05 }, 0.05);
  glowMin = Math.min(glowMin, mapper.glow);
  glowMax = Math.max(glowMax, mapper.glow);
}
assert.equal(mapper.patternId, 'cube', 'a steady 1115 Hz should choose a shape that rings there');

const before = mapper.patternId;
stepMusicMapper(mapper, { pitchHz: modeFrequency(6, 1), energy: 0.2, bass: 0.05 }, 0.05);
assert.equal(mapper.patternId, before, 'a sudden pitch change should not jump the pattern immediately');
for (let i = 0; i < 40; i++) stepMusicMapper(mapper, { pitchHz: modeFrequency(6, 1), energy: 0.22, bass: 0.05 }, 0.05);
assert.equal(mapper.patternId, 'sixty', 'a held new pitch should change the pattern');
for (let i = 0; i < 60; i++) stepMusicMapper(mapper, { pitchHz: modeFrequency(3, 1), energy: 0.22, bass: 0.05 }, 0.05);
assert.equal(mapper.patternId, 'hexagon', 'a pitch that holds more than one shape takes turns');

const beatMapper = createMusicMapper();
const beats = synthBeatTrain(sampleRate, 1.2, 120);
let beatHits = 0;
const hop = 512;
for (let start = 0; start + hop < beats.length; start += hop) {
  const slice = beats.subarray(start, start + hop);
  const energy = rms(slice);
  const beforeBeat = beatMapper.beat;
  stepMusicMapper(beatMapper, { pitchHz: 196, energy, bass: energy }, hop / sampleRate);
  if (beatMapper.beat > 0.8 && beforeBeat < 0.4) beatHits++;
}
assert.ok(beatHits >= 2, `a beat train should register beats, got ${beatHits}`);

let previousGlow = beatMapper.glow;
let fastest = 0;
for (let i = 0; i < 30; i++) {
  stepMusicMapper(beatMapper, { pitchHz: 196, energy: i % 2 ? 0.9 : 0.05, bass: i % 2 ? 0.8 : 0.02 }, 0.05);
  fastest = Math.max(fastest, Math.abs(beatMapper.glow - previousGlow) / 0.05);
  previousGlow = beatMapper.glow;
}
assert.ok(fastest <= 0.56, `glow must not flash, fastest change ${fastest} per second`);

assert.ok(demoDuration() >= 20 && demoDuration() <= 34, `demo length ${demoDuration()}`);
assert.equal(demoFreqAt(0.1), 0);
assert.ok(Math.abs(demoFreqAt(1.2) - modeFrequency(1, 1)) < 1e-6);
assert.ok(DEMO_SCORE.some((note) => note.name === 'cube'));
assert.ok(Math.abs(renderDemoSample(0.2)) < 0.4);
assert.ok(Number.isFinite(renderDemoSample(5)));

console.log('sand-audio tests passed');
console.log(`demo ${demoDuration().toFixed(1)} s, pitch ${heard.toFixed(1)} then ${heardHigh.toFixed(1)} Hz, beats ${beatHits}`);
