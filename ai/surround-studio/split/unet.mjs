// One Spleeter U-Net (Deezer, MIT licence): from the loudness picture of a song to the loudness picture of one stem.
export const FRAMES = 512, BANDS = 1024;
export function readStem(buffer) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n;
  const floats = (at, k) => new Float32Array(buffer, base + at, k);
  const bank = (b) => {
    const size = b.shape.reduce((a, c) => a * c), w = b.full === undefined ? new Float32Array(size) : floats(b.full, size);
    if (b.full === undefined) { const q = new Int8Array(buffer, base + b.q, size), pairs = b.shape[2] * b.shape[3], scale = floats(b.scale, pairs); for (let i = 0; i < size; i++) w[i] = q[i] * scale[i % pairs]; }
    return { shape: b.shape, w, bias: floats(b.bias, b.out), ...(b.norm ? { mul: floats(b.norm.mul, b.norm.n), add: floats(b.norm.add, b.norm.n) } : {}) };
  };
  return { stem: head.stem, down: head.down.map(bank), up: head.up.map(bank), last: bank(head.last) };
}
export function makeUnet(tf, data) {
  const load = (b) => ({ k: tf.tensor4d(b.w, b.shape), b: tf.tensor1d(b.bias), out: b.shape[2], ...(b.mul ? { mul: tf.tensor1d(b.mul), add: tf.tensor1d(b.add) } : {}) });
  const down = data.down.map(load), up = data.up.map(load), last = load(data.last), norm = (x, l) => tf.add(tf.mul(x, l.mul), l.add);
  return (magnitude) => tf.tidy(() => {                                          // FRAMES x BANDS x 2 numbers in, the same out
    const input = tf.tensor4d(magnitude, [1, FRAMES, BANDS, 2]), raw = []; let x = input;
    for (const l of down) { const c = tf.add(tf.conv2d(x, l.k, 2, 'same'), l.b); raw.push(c); x = raw.length < 6 ? tf.elu(norm(c, l)) : c; }
    up.forEach((l, i) => { const [, h, w] = x.shape; x = norm(tf.elu(tf.add(tf.conv2dTranspose(x, l.k, [1, h * 2, w * 2, l.out], 2, 'same'), l.b)), l); if (i < 5) x = tf.concat([raw[4 - i], x], 3); });
    return tf.mul(tf.sigmoid(tf.add(tf.conv2d(x, last.k, 1, 'same', 'NHWC', 2), last.b)), input).dataSync();
  });
}
