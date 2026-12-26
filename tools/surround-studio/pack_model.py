"""Packs Deezer's Spleeter "4 stems" weights (MIT licence) into the small files Surround Studio loads.

  python pack_model.py spleeter_4stems.safetensors <out folder>

The input is a plain copy of Deezer's 2019 checkpoint. In the big layers every filter becomes 8-bit numbers with
its own scale; everything else stays 32-bit. One file per stem: a JSON header (length first), then the numbers.
"""
import hashlib, json, struct, sys
import numpy as np
STEMS = ['vocals', 'drums', 'bass', 'other']

def read(path):
    raw = open(path, 'rb').read(); n = struct.unpack('<Q', raw[:8])[0]; head = json.loads(raw[8:8 + n]); head.pop('__metadata__', None)
    return {k: np.frombuffer(raw, np.float32, int(np.prod(v['shape'])), 8 + n + v['data_offsets'][0]).reshape(v['shape']) for k, v in head.items()}

def name(kind, i): return kind if i == 0 else f'{kind}_{i}'

def main(src, out):
    w = read(src); assert len(w) == 296
    for s, stem in enumerate(STEMS):
        parts, layers, at = [], [], 0
        def put(a):
            nonlocal at
            b = a.tobytes(); b += b'\0' * (-len(b) % 4); parts.append(b); start = at; at += len(b); return start
        def bank(k, axis):                      # axis = the output channel
            a = w[k + '/kernel']
            if a.size < 110_000: return dict(shape=list(a.shape), out=a.shape[axis], full=put(a), bias=put(w[k + '/bias']))
            # every small filter (height x width) has its own scale
            scale = np.maximum(np.abs(a).max(axis=(0, 1)) / 127, 1e-12).astype(np.float32); q = np.rint(a / scale).clip(-127, 127).astype(np.int8)
            return dict(shape=list(a.shape), out=a.shape[axis], q=put(q), scale=put(scale), bias=put(w[k + '/bias']))
        def norm(k):                            # batch normalisation written as one multiply and one add
            m = w[k + '/gamma'] / np.sqrt(w[k + '/moving_variance'] + 1e-3); return dict(n=len(m), mul=put(m.astype(np.float32)), add=put((w[k + '/beta'] - w[k + '/moving_mean'] * m).astype(np.float32)))
        down = [dict(bank(name('conv2d', 7 * s + i), 3), norm=norm(name('batch_normalization', 12 * s + i))) for i in range(6)]
        up = [dict(bank(name('conv2d_transpose', 6 * s + i), 2), norm=norm(name('batch_normalization', 12 * s + 6 + i))) for i in range(6)]
        head = json.dumps(dict(stem=stem, down=down, up=up, last=bank(name('conv2d', 7 * s + 6), 3))).encode(); head += b' ' * (-len(head) % 4)
        data = struct.pack('<I', len(head)) + head + b''.join(parts); open(f'{out}/{stem}.bin', 'wb').write(data); print(stem, len(data), hashlib.sha256(data).hexdigest()[:16])

main(*sys.argv[1:])
