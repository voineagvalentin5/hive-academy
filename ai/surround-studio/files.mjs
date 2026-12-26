// Panning for a ring of real speakers, and writing WAV files.
const RAD = Math.PI / 180;
// The usual 5.1 home layout (ITU-R BS.775), in the order a WAV file keeps the channels.
export const FIVE_ONE = Object.freeze({ names: ['Front left', 'Front right', 'Center', 'Low (empty)', 'Back left', 'Back right'], angles: [-30, 30, 0, null, -110, 110] });
const RING = [4, 0, 2, 1, 5].map((i) => ({ i, a: FIVE_ONE.angles[i] }));     // around the listener, from back left to back right
// How loud each speaker plays a point: the two speakers beside its direction share it (Pulkki's pairwise panning), points
// above or below spread over all five, and it gets quieter with distance. The squares always add up to the same loudness.
export function speakerGains([x, y, z]) {
  const r = Math.hypot(x, y, z) || 1e-6, az = Math.atan2(x, -z) / RAD, flat = Math.hypot(x, z) / r, out = new Float32Array(6);
  for (let k = 0; k < 5; k++) {
    const p = RING[k], q = RING[(k + 1) % 5], span = (q.a - p.a + 360) % 360, at = (az - p.a + 720) % 360; if (at > span + 1e-9) continue;
    const s = Math.sin(span * RAD), g = Math.sin((span - at) * RAD) / s, h = Math.sin(at * RAD) / s, n = Math.hypot(g, h) || 1; out[p.i] = g / n; out[q.i] = h / n; break;
  }
  const far = 1 / Math.max(1, r); for (const { i } of RING) out[i] = far * Math.sqrt(flat * flat * out[i] * out[i] + (1 - flat * flat) / 5);
  return out;
}
const text = (view, at, s) => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)); };
// 16-bit WAV. More than two channels need the longer header that says which speaker each one is for.
export function wavFile(channels, rate) {
  const n = channels[0].length, c = channels.length, wide = c > 2, head = wide ? 68 : 44, size = n * c * 2, buffer = new ArrayBuffer(head + size), v = new DataView(buffer); let peak = 0;
  for (const x of channels) for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > peak) peak = a; }
  const gain = peak > 0.985 ? 0.985 / peak : 1;                              // only turned down if it would clip
  text(v, 0, 'RIFF'); v.setUint32(4, head - 8 + size, true); text(v, 8, 'WAVEfmt '); v.setUint32(16, wide ? 40 : 16, true); v.setUint16(20, wide ? 0xfffe : 1, true); v.setUint16(22, c, true); v.setUint32(24, rate, true); v.setUint32(28, rate * c * 2, true); v.setUint16(32, c * 2, true); v.setUint16(34, 16, true);
  if (wide) { v.setUint16(36, 22, true); v.setUint16(38, 16, true); v.setUint32(40, 0x3f, true); [1, 0, 0, 0, 0, 0, 16, 0, 128, 0, 0, 170, 0, 56, 155, 113].forEach((b, i) => v.setUint8(44 + i, b)); }
  text(v, head - 8, 'data'); v.setUint32(head - 4, size, true);
  const out = new Int16Array(buffer, head, n * c); let seed = 1; const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < c; k++) { const x = channels[k]; for (let i = 0, j = k; i < n; i++, j += c) { const s = x[i] * gain; out[j] = s === 0 ? 0 : Math.max(-32768, Math.min(32767, Math.round(s * 32767 + noise() - noise()))); } }
  return { buffer, peak, gain };
}
