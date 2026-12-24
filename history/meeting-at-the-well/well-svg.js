/* Original illustrated well. Used when WebGL is missing, and as the first paint. */

const STONE = ['#8a7358', '#9c8466', '#7a654c', '#b19572', '#6e5a44'];

export function wellSvg(scene = {}) {
  const light = scene.light || 'day';
  const sky = {
    dawn: ['#3a2a38', '#c9845a', '#f0c48a'],
    day: ['#6ea0c4', '#d7c39a', '#efe0b8'],
    noon: ['#8eb7d4', '#ead7a4', '#f6e7bc'],
    evening: ['#2a2438', '#c46a3a', '#f0b56a'],
    dusk: ['#141820', '#3a3048', '#8a6a48']
  }[light] || ['#6ea0c4', '#d7c39a', '#efe0b8'];

  const lid = scene.lid
    ? '<ellipse cx="200" cy="168" rx="62" ry="16" fill="#6d5a45" stroke="#3d3228" stroke-width="2"/>'
    : '<ellipse cx="200" cy="168" rx="48" ry="14" fill="#1b3a48"/><ellipse cx="200" cy="166" rx="40" ry="10" fill="#2f6d82" opacity=".9"/>';

  const trough = scene.trough
    ? '<path d="M268 214 h78 a8 8 0 0 1 8 8 v16 a8 8 0 0 1 -8 8 h-78 a8 8 0 0 1 -8 -8 v-16 a8 8 0 0 1 8 -8z" fill="#7d6a52" stroke="#3d3228"/><ellipse cx="307" cy="222" rx="34" ry="6" fill="#2f6d82"/>'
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
    ? '<ellipse cx="200" cy="168" rx="70" ry="22" fill="#7fd4ea" opacity=".28"/>'
    : '';

  let stones = '';
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 7; i++) {
      const x = 128 + i * 22 + (row % 2) * 8;
      const y = 176 + row * 16;
      stones += `<rect x="${x}" y="${y}" width="20" height="14" rx="2" fill="${STONE[(i + row) % STONE.length]}" stroke="#3d3228" stroke-width=".6"/>`;
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="An illustrated stone well. No people are shown.">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${sky[0]}"/>
      <stop offset=".55" stop-color="${sky[1]}"/>
      <stop offset="1" stop-color="${sky[2]}"/>
    </linearGradient>
  </defs>
  <rect width="400" height="300" fill="url(#sky)"/>
  <ellipse cx="200" cy="268" rx="190" ry="28" fill="#6b5a3e"/>
  <ellipse cx="200" cy="250" rx="150" ry="18" fill="#7a6848"/>
  ${garden}
  ${glow}
  <rect x="132" y="168" width="136" height="78" rx="8" fill="#8a7358"/>
  ${stones}
  <ellipse cx="200" cy="168" rx="70" ry="20" fill="#9c8466" stroke="#3d3228"/>
  ${lid}
  <rect x="148" y="78" width="8" height="92" fill="#5a4630"/>
  <rect x="244" y="78" width="8" height="92" fill="#5a4630"/>
  <rect x="142" y="72" width="116" height="10" rx="3" fill="#6b5340"/>
  <path d="M200 82 v70" stroke="#d8c39a" stroke-width="2"/>
  <rect x="190" y="148" width="20" height="16" rx="2" fill="#6d5a45" stroke="#3d3228"/>
  ${trough}${pitcher}${waterpot}${bottle}${vessels}
</svg>`;
}
