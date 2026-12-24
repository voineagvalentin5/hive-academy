/* Original illustrated well. Used when WebGL is missing, and as the first paint. */

const STONE = ['#cbb892', '#b7a27e', '#d4c4a0', '#a89070', '#c2ae88', '#9c8668', '#d0bc98'];

function ringCourse(cy, rx, ry, count, seed, thick) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const a0 = (i / count) * Math.PI * 2 + (seed % 2) * 0.16;
    const a1 = a0 + (Math.PI * 2) / count - 0.05;
    const x0 = 200 + Math.cos(a0) * rx;
    const y0 = cy + Math.sin(a0) * ry;
    const x1 = 200 + Math.cos(a1) * rx;
    const y1 = cy + Math.sin(a1) * ry;
    const ix0 = 200 + Math.cos(a0) * (rx - thick);
    const iy0 = cy + Math.sin(a0) * (ry - thick * 0.28);
    const ix1 = 200 + Math.cos(a1) * (rx - thick);
    const iy1 = cy + Math.sin(a1) * (ry - thick * 0.28);
    out += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${rx} ${ry} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L${ix1.toFixed(1)} ${iy1.toFixed(1)} A${(rx - thick).toFixed(1)} ${(ry - thick * 0.28).toFixed(1)} 0 0 0 ${ix0.toFixed(1)} ${iy0.toFixed(1)} Z" fill="${STONE[(i + seed) % STONE.length]}" stroke="#4a3b2c" stroke-width="0.7"/>`;
  }
  return out;
}

export function wellSvg(scene = {}) {
  const light = scene.light || 'day';
  const sky = {
    dawn: ['#3a2a38', '#c9845a', '#f0c48a'],
    day: ['#6ea0c4', '#d7c39a', '#efe0b8'],
    noon: ['#8eb7d4', '#ead7a4', '#f6e7bc'],
    evening: ['#2a2438', '#c46a3a', '#f0b56a'],
    dusk: ['#141820', '#3a3048', '#8a6a48']
  }[light] || ['#6ea0c4', '#d7c39a', '#efe0b8'];

  const water = scene.lid
    ? '<ellipse cx="200" cy="148" rx="46" ry="12" fill="#6d5a45" stroke="#3d3228" stroke-width="2"/>'
    : '<ellipse cx="200" cy="158" rx="38" ry="10" fill="#1a3d4a"/><ellipse cx="200" cy="156" rx="30" ry="7" fill="#2f7f9a"/><ellipse cx="188" cy="154" rx="9" ry="2.5" fill="#e7f7ff" opacity=".4"/>';

  const trough = scene.trough
    ? '<g transform="translate(262 208)"><path d="M6 8 h74 a6 6 0 0 1 6 6 v22 a6 6 0 0 1 -6 6 h-74 a6 6 0 0 1 -6 -6 v-22 a6 6 0 0 1 6 -6z" fill="#c4b8a2" stroke="#5a4630" stroke-width="1.4"/><path d="M14 14 h58 a4 4 0 0 1 4 4 v12 a4 4 0 0 1 -4 4 h-58 a4 4 0 0 1 -4 -4 v-12 a4 4 0 0 1 4 -4z" fill="#8d8474"/><ellipse cx="43" cy="22" rx="24" ry="5" fill="#2f7f9a"/><ellipse cx="34" cy="20" rx="7" ry="1.6" fill="#e7f7ff" opacity=".35"/></g>'
    : '';

  const pitcher = scene.pitcher
    ? '<g transform="translate(92 196)"><path d="M8 8 h22 l4 28 h-30z" fill="#c4a06a" stroke="#5a4630"/><path d="M30 14 q14 4 10 16" fill="none" stroke="#5a4630" stroke-width="3"/></g>'
    : '';

  const waterpot = scene.waterpot
    ? '<g transform="translate(300 188)"><ellipse cx="16" cy="8" rx="12" ry="5" fill="#b08958"/><path d="M4 8 h24 l-3 30 h-18z" fill="#c4a06a" stroke="#5a4630"/></g>'
    : '';

  const bottle = scene.bottle
    ? '<g transform="translate(86 208)"><rect x="6" y="8" width="14" height="22" rx="4" fill="#8aa0a8" stroke="#3d4a50"/><rect x="10" y="2" width="6" height="8" fill="#6d8088"/></g>'
    : '';

  const vessels = scene.vessels
    ? '<g transform="translate(278 206)"><rect x="0" y="10" width="18" height="22" rx="3" fill="#8a7358"/><rect x="24" y="6" width="18" height="26" rx="3" fill="#9c8466"/></g>'
    : '';

  const garden = scene.garden
    ? '<g opacity=".9"><circle cx="58" cy="214" r="16" fill="#3f6a3a"/><circle cx="78" cy="220" r="12" fill="#4d7a42"/><circle cx="338" cy="216" r="14" fill="#3f6a3a"/></g>'
    : '';

  const glow = scene.living
    ? '<ellipse cx="200" cy="154" rx="58" ry="16" fill="#7fd4ea" opacity=".28"/>'
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet" role="img" aria-label="An illustrated stone well. No people are shown.">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${sky[0]}"/>
      <stop offset=".55" stop-color="${sky[1]}"/>
      <stop offset="1" stop-color="${sky[2]}"/>
    </linearGradient>
  </defs>
  <rect width="400" height="300" fill="url(#sky)"/>
  <ellipse cx="200" cy="268" rx="190" ry="28" fill="#6b5a3e"/>
  <ellipse cx="200" cy="248" rx="128" ry="16" fill="#5a4a34" opacity=".45"/>
  ${garden}
  ${glow}
  <ellipse cx="200" cy="220" rx="86" ry="18" fill="#6a5840"/>
  <path d="M124 164 v50 a76 20 0 0 0 152 0 v-50" fill="#3a3128"/>
  ${ringCourse(176, 78, 20, 11, 1, 12)}
  ${ringCourse(190, 78, 20, 11, 2, 12)}
  ${ringCourse(204, 78, 20, 11, 3, 12)}
  ${ringCourse(216, 78, 20, 11, 4, 12)}
  <ellipse cx="200" cy="150" rx="88" ry="22" fill="#cbb892" stroke="#5a4630"/>
  <ellipse cx="200" cy="150" rx="46" ry="12" fill="#241e18"/>
  ${water}
  <rect x="146" y="60" width="8" height="96" fill="#5a4630"/>
  <rect x="246" y="60" width="8" height="96" fill="#5a4630"/>
  <rect x="140" y="54" width="120" height="10" rx="3" fill="#6b5340"/>
  <path d="M200 64 v64" stroke="#d8c39a" stroke-width="2"/>
  <rect x="190" y="126" width="20" height="16" rx="2" fill="#6d5a45" stroke="#3d3228"/>
  ${trough}${pitcher}${waterpot}${bottle}${vessels}
</svg>`;
}
