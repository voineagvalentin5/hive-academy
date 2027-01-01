// Canvas drawing for the Hive Academy: the live labels on the HUD and the
// centre stage the modules draw into. Colours are the HUD model's own.

import * as THREE from 'three';
import { fitText, wrapText } from '../panel-text.js';

export { fitText, wrapText };

// The design's palette (hud_build.py): frosted slate glass with gold rims
// and glows, cream lettering. The names are the ones the modules use.
export const COLORS = {
  navy: '#3d3f45', // a button's face
  deep: '#24272d',
  raised: '#56585d',
  line: '#8f8068',
  gold: '#E8B964',
  bright: '#FFDC8C',
  white: '#EFEBE0',
  cream: '#F8E5BD',
  muted: '#BFB6A4',
  active: '#6C5937', // a chosen button: the quest button's gold-brown
  hover: '#56503f',
  good: '#BBE09E',
  bad: '#F2A189',
  glassTop: '#66625F',
  glassMid: '#4F5156',
  glassCore: '#45484F',
  glassEdge: '#9E8E70',
};

// Open fonts standing in for the design's (Tw Cen MT, Perpetua, Constantia,
// Times, Microsoft YaHei): Jost, Cinzel, Lora, and one-glyph subsets for the
// π and 文 icons. vendor/fonts/README.md lists them and their licence.
export const FONT = {
  sans: '"Academy Sans", "Segoe UI", Roboto, "Noto Sans", "DejaVu Sans", Arial, sans-serif',
  serif: '"Academy Serif", Georgia, "Noto Serif", "DejaVu Serif", "Times New Roman", serif',
  title: '"Academy Title", "Academy Serif", Georgia, "Noto Serif", serif',
  glyphs: '"Academy Glyphs", "Academy Serif", "Noto Sans CJK SC", "Microsoft YaHei", serif',
  hebrew: '"Noto Serif Hebrew", "Noto Sans Hebrew", "SBL Hebrew", "Times New Roman", "DejaVu Sans", serif',
};

const FONT_FILES = [
  ['Academy Sans', 'jost-latin-400-normal.woff2', { weight: '400' }],
  ['Academy Sans', 'jost-latin-500-normal.woff2', { weight: '500' }],
  ['Academy Title', 'cinzel-latin-500-normal.woff2', { weight: '500' }],
  ['Academy Serif', 'lora-latin-400-normal.woff2', { weight: '400' }],
  ['Academy Serif', 'lora-latin-400-italic.woff2', { weight: '400', style: 'italic' }],
  ['Academy Serif', 'lora-latin-600-normal.woff2', { weight: '600' }],
  ['Academy Glyphs', 'academy-glyphs-pi.woff2', { unicodeRange: 'U+03C0' }],
  ['Academy Glyphs', 'academy-glyphs-han.woff2', { unicodeRange: 'U+6587' }],
];

// Load the fonts before anything draws with them. A font that fails to load
// falls back to the next in its stack.
export async function loadFonts(base = new URL('../../vendor/fonts/', import.meta.url)) {
  if (typeof FontFace === 'undefined') return;
  await Promise.all(FONT_FILES.map(async ([family, file, descriptors]) => {
    try {
      const face = new FontFace(family, `url(${new URL(file, base).href}) format("woff2")`, descriptors);
      document.fonts.add(await face.load());
    } catch (err) {
      console.warn(`Academy font ${file} did not load: ${err.message}`);
    }
  }));
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// Letter spacing where the canvas supports it (Chromium does).
export function spaced(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`;
}

// A transparent canvas on a plane, sized in metres (or design units) with
// `ppu` canvas pixels per unit. `draw(ctx, w, h)` paints it.
export function createCanvasPlane({ width, height, ppu = 256, draw, renderOrder = 2 }) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(width * ppu));
  canvas.height = Math.max(2, Math.round(height * ppu));
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
  );
  mesh.renderOrder = renderOrder;
  const plane = {
    mesh, canvas, ctx, texture,
    draw,
    redraw(...args) {
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      plane.draw?.(ctx, canvas.width, canvas.height, ...args);
      ctx.restore();
      texture.needsUpdate = true;
    },
  };
  return plane;
}

// The centre stage: one big canvas panel the modules draw into, with hit
// regions registered as they draw (buttons, list rows), so the pointer can
// be mapped from the panel's UV to whatever is under it.
export function createStage({ width = 1.36, height = 0.8, ppm = 1320 }) {
  const W = Math.round(width * ppm);
  const H = Math.round(height * ppm);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: true, toneMapped: false }),
  );
  mesh.renderOrder = 3;
  mesh.userData.hit = { kind: 'stage' };

  // The slab: the panel's glass is its own plane, a few centimetres behind
  // what is written on it, so the content floats clear of the glass and
  // moves against it as you lean. Drawn once.
  const SLAB_GAP = 0.035; // metres behind the content
  const slabCanvas = document.createElement('canvas');
  slabCanvas.width = W;
  slabCanvas.height = H;
  const slabTexture = new THREE.CanvasTexture(slabCanvas);
  slabTexture.colorSpace = THREE.SRGBColorSpace;
  slabTexture.anisotropy = 4;
  const slab = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: slabTexture, transparent: true, depthWrite: false, toneMapped: false }),
  );
  slab.position.z = -SLAB_GAP;
  slab.scale.setScalar(1 + SLAB_GAP / 1.36); // from your eyes it is the same size as the content
  slab.renderOrder = 2;
  mesh.add(slab);

  let regions = [];
  let hoverId = null;
  let painter = null;
  let pressId = null;
  let drag = null; // the region that has the press: { region, x, y, w, h, px, py } (its geometry as it was when the drag began)
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const dragEvent = (phase) => ({
    phase,
    px: drag.px,
    py: drag.py,
    x: clamp01((drag.px - drag.x) / drag.w),
    y: clamp01((drag.py - drag.y) / drag.h),
    region: drag.region,
  });

  const ui = {
    W, H,
    isHover: (id) => hoverId === id,
    isPressed: (id) => pressId === id,
    region(id, x, y, w, h, onSelect, extra = {}) {
      regions.push({ id, x, y, w, h, onSelect, ...extra });
    },
    // A button in the design's style: frosted glass with a gold rim that
    // glows under the pointer; gold-brown when it is the active choice.
    button(id, x, y, w, h, label, onSelect, { active = false, disabled = false, size = 30, align = 'center', icon = null } = {}) {
      const hover = !disabled && hoverId === id;
      const lit = active || hover;
      ctx.save();
      roundRect(ctx, x, y, w, h, Math.min(22, h / 2.4));
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      if (active) {
        g.addColorStop(0, '#A88A52'); g.addColorStop(0.35, '#6C5937'); g.addColorStop(1, '#4D4434');
      } else if (hover) {
        g.addColorStop(0, '#6E6555'); g.addColorStop(1, '#4A4538');
      } else {
        g.addColorStop(0, disabled ? '#4a4a4c' : '#5C5A57'); g.addColorStop(1, disabled ? '#38393d' : '#3D3F45');
      }
      ctx.fillStyle = g;
      ctx.fill();
      if (lit) { ctx.shadowColor = 'rgba(240,165,48,0.75)'; ctx.shadowBlur = 14; }
      ctx.lineWidth = lit ? 3 : 2;
      ctx.strokeStyle = disabled ? '#5c5a55' : lit ? COLORS.bright : '#C9A86A';
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = disabled ? '#7d7a73' : lit ? '#FBEFD2' : COLORS.white;
      ctx.font = `500 ${size}px ${FONT.sans}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = align;
      spaced(ctx, 1.5);
      const text = icon ? `${icon}  ${label}` : label;
      const tx = align === 'center' ? x + w / 2 : x + 22;
      ctx.fillText(fitText(ctx, text, w - 32), tx, y + h / 2 + 1);
      ctx.restore();
      if (!disabled && onSelect) regions.push({ id, x, y, w, h, onSelect });
    },
    // A selectable list row.
    row(id, x, y, w, h, onSelect, { selected = false } = {}) {
      const hover = hoverId === id;
      if (selected || hover) {
        ctx.save();
        roundRect(ctx, x, y, w, h, 14);
        ctx.fillStyle = selected ? 'rgba(232,185,100,0.22)' : 'rgba(255,220,140,0.08)';
        ctx.fill();
        if (selected) { ctx.shadowColor = 'rgba(240,165,48,0.6)'; ctx.shadowBlur = 10; }
        ctx.lineWidth = selected ? 2.5 : 1.5;
        ctx.strokeStyle = selected ? COLORS.bright : 'rgba(232,185,100,0.6)';
        ctx.stroke();
        ctx.restore();
      }
      if (onSelect) regions.push({ id, x, y, w, h, onSelect });
    },
    text(str, x, y, { font = `28px ${FONT.sans}`, color = COLORS.white, align = 'left', maxWidth = null, baseline = 'alphabetic', spacing = 0 } = {}) {
      ctx.save();
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = baseline;
      spaced(ctx, spacing);
      ctx.fillText(maxWidth ? fitText(ctx, str, maxWidth) : str, x, y);
      ctx.restore();
    },
    // Wrapped paragraph; returns the y below it.
    para(str, x, y, w, { font = `28px ${FONT.sans}`, color = COLORS.white, lineHeight = 40, maxLines = 12 } = {}) {
      ctx.save();
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textBaseline = 'alphabetic';
      const lines = wrapText(ctx, str, w, maxLines);
      lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
      ctx.restore();
      return y + lines.length * lineHeight;
    },
    // Small round status mark: done (filled, check), or open ring.
    check(x, y, r, done, { color = COLORS.gold } = {}) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(2, r * 0.18);
      ctx.strokeStyle = color;
      if (done) {
        ctx.fillStyle = COLORS.bright;
        ctx.fill();
        ctx.strokeStyle = COLORS.deep;
        ctx.lineWidth = Math.max(2.5, r * 0.28);
        ctx.beginPath();
        ctx.moveTo(x - r * 0.45, y + r * 0.02);
        ctx.lineTo(x - r * 0.1, y + r * 0.36);
        ctx.lineTo(x + r * 0.5, y - r * 0.38);
      }
      ctx.stroke();
      ctx.restore();
    },
    chip(str, x, y, { color = COLORS.gold, fill = 'rgba(201,163,106,0.14)', size = 22 } = {}) {
      ctx.save();
      ctx.font = `600 ${size}px ${FONT.sans}`;
      spaced(ctx, 1.5);
      const w = ctx.measureText(str).width + size * 1.2;
      const h = size * 1.6;
      roundRect(ctx, x, y, w, h, h / 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      ctx.fillText(str, x + size * 0.6, y + h / 2 + 1);
      ctx.restore();
      return w;
    },
    // A fine gold rule that fades out at both ends, like the design's.
    divider(x, y, w) {
      ctx.save();
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, 'rgba(232,201,143,0)');
      g.addColorStop(0.12, 'rgba(232,201,143,0.65)');
      g.addColorStop(0.88, 'rgba(232,201,143,0.65)');
      g.addColorStop(1, 'rgba(232,201,143,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, 2);
      ctx.restore();
    },
  };

  // The glass slab, drawn once: the design's frosted slate with a pale edge
  // and a glowing gold rim.
  {
    const c = slabCanvas.getContext('2d');
    c.save();
    roundRect(c, 26, 26, W - 52, H - 52, 40);
    const g = c.createLinearGradient(0, 26, 0, H - 26);
    g.addColorStop(0, 'rgba(104,100,96,0.96)');
    g.addColorStop(0.16, 'rgba(82,83,88,0.96)');
    g.addColorStop(1, 'rgba(64,67,75,0.96)');
    c.shadowColor = 'rgba(240,165,48,0.5)';
    c.shadowBlur = 18;
    c.fillStyle = g;
    c.fill();
    c.shadowBlur = 0;
    c.lineWidth = 7;
    c.strokeStyle = 'rgba(168,152,122,0.45)';
    c.stroke();
    c.shadowColor = 'rgba(255,190,90,0.8)';
    c.shadowBlur = 10;
    c.lineWidth = 3;
    c.strokeStyle = COLORS.gold;
    c.stroke();
    c.restore();
    slabTexture.needsUpdate = true;
  }
  // The title, subtitle and close button of a section: they float on the
  // slab with the rest of the content.
  function frame(title, subtitle, onClose) {
    // a long title is written smaller before it is cut
    const said = title.toUpperCase();
    ctx.save();
    const size = [50, 44, 38, 33].find((s) => { ctx.font = `500 ${s}px ${FONT.title}`; return ctx.measureText(said).width + said.length * 4 <= W - 300; }) ?? 33;
    ctx.restore();
    ui.text(said, 64, 98, { font: `500 ${size}px ${FONT.title}`, color: '#F8E9CC', spacing: 4, maxWidth: W - 300 });
    if (subtitle) ui.text(subtitle, 66, 140, { font: `26px ${FONT.sans}`, color: COLORS.muted, maxWidth: W - 300 });
    ui.divider(48, 164, W - 96);
    if (onClose) ui.button('stage-close', W - 128, 44, 72, 72, '×', onClose, { size: 44 });
  }

  const stage = {
    mesh, canvas, ctx, texture, ui, W, H,
    body: { x: 64, y: 190, w: W - 128, h: H - 230 },
    // painter(ctx, ui) draws everything (frame included); kept so hover can
    // redraw with the same content.
    paint(fn) {
      painter = fn;
      stage.redraw();
    },
    // Draw order: the slab, then the content.
    setOrder(base) {
      slab.renderOrder = base;
      mesh.renderOrder = base + 1;
    },
    slab,
    redraw() {
      regions = [];
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      painter?.(ctx, ui, frame);
      ctx.restore();
      texture.needsUpdate = true;
    },
    clear() {
      painter = null;
      regions = [];
      hoverId = null;
      drag = null;
      pressId = null;
      ctx.clearRect(0, 0, W, H);
      texture.needsUpdate = true;
    },
    regionAt(uv) {
      if (!uv) return null;
      const px = uv.x * W;
      const py = (1 - uv.y) * H;
      for (let i = regions.length - 1; i >= 0; i--) {
        const r = regions[i];
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return { ...r, px, py };
      }
      return null;
    },
    hover(uv) {
      const id = stage.regionAt(uv)?.id ?? null;
      if (id === hoverId) return false;
      hoverId = id;
      stage.redraw();
      return true;
    },
    leave() {
      if (hoverId === null) return;
      hoverId = null;
      stage.redraw();
    },
    select(uv) {
      const r = stage.regionAt(uv);
      if (!r?.onSelect) return false;
      r.onSelect(r);
      return true;
    },
    // Dragging. A region registered with onDrag (a slider, a grid you draw on, a page you scroll) takes the press, every move after it
    // (positions keep coming when the pointer leaves the region: they are clamped to it) and the release. onDrag is called with
    // { phase: 'start' | 'move' | 'end', x, y, px, py, region }: x and y run 0..1 across the region, px and py are panel pixels.
    // A region with onDrag does not also get onSelect: a click on it is a drag that starts and ends in place.
    beginDrag(uv) {
      const r = stage.regionAt(uv);
      if (!r?.onDrag) return false;
      drag = { region: r, x: r.x, y: r.y, w: r.w, h: r.h, px: r.px, py: r.py };
      pressId = r.id;
      r.onDrag(dragEvent('start'));
      return true;
    },
    moveDrag(uv) {
      if (!drag || !uv) return false;
      drag.px = uv.x * W;
      drag.py = (1 - uv.y) * H;
      drag.region.onDrag(dragEvent('move'));
      return true;
    },
    endDrag(uv) {
      if (!drag) return false;
      if (uv) { drag.px = uv.x * W; drag.py = (1 - uv.y) * H; }
      const e = dragEvent('end');
      const r = drag.region;
      drag = null;
      pressId = null;
      r.onDrag(e);
      return true;
    },
    get dragging() { return drag !== null; },
    // The regions the last paint registered (for tests and for finding what is on the panel).
    regionList() { return regions.map(({ id, x, y, w, h }) => ({ id, x, y, w, h })); },
    get hoverId() { return hoverId; },
    setPressed(id) { pressId = id; },
  };
  return stage;
}
