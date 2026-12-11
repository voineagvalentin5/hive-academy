// Small loaders for the baked ocean grids in ../../data/ocean/ (static files, fetched from this site only).
// ETOPO: Int16 metres, rows north -> south, columns eastward from lon0. OSCAR: Int16 cm/s u then v, NaN = -32768.
export async function loadGrid(name) { const base = import.meta.url; // paths relative to this file
  const meta = await (await fetch(new URL(`../../data/ocean/${name}.json`, base))).json();
  const r = await fetch(new URL(`../../data/ocean/${meta.file}`, base)); if (!r.ok) throw new Error(`${meta.file}: HTTP ${r.status}`);
  const buf = await r.arrayBuffer(); return { meta, data: new Int16Array(buf) };
}
/** bilinear sample of one Int16 plane; null if any corner is missing (-32768); longitudes wrap. */
export function sampleGrid(meta, data, lat, lon, plane = 0, missing = -32768) {
  const { width: W, height: H, lat0, dlat, lon0, dlon } = meta; const off = plane * W * H;
  const y = (lat - lat0) / dlat; if (y < -0.5 || y > H - 0.5) return null; const yc = Math.max(0, Math.min(H - 1.000001, y));
  let x = ((lon - lon0) / dlon) % W; if (x < 0) x += W;
  const i0 = Math.floor(x), i1 = (i0 + 1) % W, j0 = Math.floor(yc), j1 = Math.min(H - 1, j0 + 1), f = x - i0, g = yc - j0;
  const a = data[off + j0 * W + i0], b = data[off + j0 * W + i1], c = data[off + j1 * W + i0], d = data[off + j1 * W + i1];
  if (a === missing || b === missing || c === missing || d === missing) return null;
  return (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g;
}
