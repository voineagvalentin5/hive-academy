// The reader: any page of the lab's sites, shown on the stage without leaving the VR session. It fetches the page, takes out what is
// written on it (blocks.js), lays it out in a column (layout.js) and draws it with the HUD's own look: headings, words, lists, tables,
// pictures, and links as buttons. Following a link opens the next page the same way (router.js decides how). Nothing on the page runs.

import { COLORS, FONT, roundRect } from '../ui.js';
import { blocksFromDocument } from './blocks.js';
import { layout } from './layout.js';
import { isLabHost, normalize } from './router.js';

const MONO = '"DejaVu Sans Mono", "Cascadia Mono", Menlo, Consolas, monospace';
export const STYLE = {
  h1: { font: `600 54px ${FONT.serif}`, lh: 66, color: COLORS.bright },
  h2: { font: `600 40px ${FONT.serif}`, lh: 52, color: COLORS.bright },
  h3: { font: `600 32px ${FONT.serif}`, lh: 44, color: COLORS.cream },
  h4: { font: `500 28px ${FONT.sans}`, lh: 40, color: COLORS.cream },
  p: { font: `28px ${FONT.sans}`, lh: 42, color: COLORS.white },
  li: { font: `27px ${FONT.sans}`, lh: 40, color: COLORS.white },
  quote: { font: `italic 28px ${FONT.serif}`, lh: 42, color: COLORS.cream },
  pre: { font: `22px ${MONO}`, lh: 32, color: COLORS.muted },
  eyebrow: { font: `500 20px ${FONT.sans}`, lh: 28, color: COLORS.gold, spacing: 3 },
  caption: { font: `22px ${FONT.sans}`, lh: 30, color: COLORS.muted },
  gapHeading: { h1: 0, h2: 44, h3: 30, h4: 22 },
  chip: { font: `500 22px ${FONT.sans}`, h: 52, padX: 20 },
  link: { font: `500 28px ${FONT.sans}`, h: 76, lh: 36, padX: 30 },
  card: {
    pad: 26, eyebrowFont: `500 20px ${FONT.sans}`, eyebrowLh: 28, titleFont: `600 36px ${FONT.serif}`, titleLh: 46, textFont: `25px ${FONT.sans}`, textLh: 35,
  },
  img: { minH: 220, maxH: 460, ratio: 0.5 },
  table: { font: `24px ${FONT.sans}`, headFont: `600 24px ${FONT.sans}`, lh: 34, pad: 12, gap: 8 },
};

const MAX_BYTES = 2_500_000; // what is read of a page (the Rosetta Logos page alone is 1.2 MB)
const COLUMN = 1180; // the width of the column of words, in panel pixels
const TAP_MOVE = 14; // a press that moves less than this is a tap

/**
 * A reader for the page at `url`.
 * host: { area, ui, ctx, repaint(), open(href), fetch }, see pages.js.
 */
export function createReader({ url, host, parse }) {
  let state = 'loading'; // 'loading' | 'ready' | 'error'
  let failure = '';
  let page = null; // { title, description, blocks }
  let laid = null; // the layout, for the width it was made at
  let laidWidth = 0;
  let scroll = 0;
  let wanted = 0;
  const pictures = new Map(); // src -> ImageBitmap | 'loading' | 'failed'
  let active = 0;

  const readParse = parse ?? ((html, base) => blocksFromDocument(new DOMParser().parseFromString(html, 'text/html'), base));

  async function load() {
    try {
      const res = await host.fetch(url.href, { credentials: 'omit', redirect: 'follow' });
      if (!res.ok) throw new Error(res.status === 404 ? 'That page is not there (404).' : `The site answered ${res.status}.`);
      const final = normalize(res.url || url.href);
      if (!final) throw new Error('That page sent you somewhere outside the lab’s sites.');
      const type = res.headers.get('content-type') ?? '';
      if (!/html/i.test(type)) throw new Error('That is not a web page.');
      const html = (await res.text()).slice(0, MAX_BYTES);
      page = readParse(html, final.href);
      // An app or a VR scene has almost no words of its own on its page: say so, so the empty page is not a mystery.
      const chars = page.blocks.reduce((n, b) => n + (b.text?.length ?? b.title?.length ?? 0), 0);
      if (chars < 300) {
        page.blocks.push({ t: 'p', text: 'Only a few words of this page can be shown here: it is an app, or a VR scene, that runs on its own page. "Open in the Quest Browser" below opens it there, and Back returns you to the Academy.', links: [] });
      }
      state = 'ready';
    } catch (err) {
      state = 'error';
      failure = err?.message?.startsWith?.('Failed to fetch') || err?.name === 'TypeError' ? 'The page could not be reached. Is the headset online?' : (err?.message ?? 'The page could not be read.');
    }
    host.repaint();
  }
  load();

  async function loadPicture(src) {
    if (pictures.has(src) || pictures.size >= 14) return;
    let u;
    try { u = new URL(src); } catch { return; }
    if (u.protocol !== 'https:' || !isLabHost(u)) { pictures.set(src, 'failed'); return; }
    pictures.set(src, 'loading');
    while (active >= 2) await new Promise((r) => setTimeout(r, 120)); // two at a time keep the headset smooth
    active += 1;
    try {
      const res = await host.fetch(src, { credentials: 'omit', mode: 'cors' });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      if (blob.size > 12_000_000) throw new Error('too large');
      // Decoded at a size the panel can use: a 6144-pixel picture would take a headset's memory for nothing.
      pictures.set(src, await createImageBitmap(blob, { resizeWidth: 1100, resizeQuality: 'medium' }));
    } catch {
      pictures.set(src, 'failed');
    } finally {
      active -= 1;
    }
    host.repaint();
  }

  const clamp = (v, max) => Math.max(0, Math.min(max, v));

  function ensureLayout(ctx, width) {
    if (laid && laidWidth === width) return;
    const measure = (text, font) => { ctx.font = font; return ctx.measureText(text).width; };
    laid = layout(page.blocks, { width, measure, style: STYLE });
    laidWidth = width;
  }

  // One region for a thing you can tap. Dragging it moves the page instead (a tap is a press that hardly moves).
  function tappable(id, x, y, w, h, onTap) {
    let from = null;
    host.ui.region(id, x, y, w, h, null, {
      onDrag: (e) => {
        if (e.phase === 'start') from = { py: e.py, scroll: wanted, moved: 0 };
        else if (from) {
          from.moved = Math.max(from.moved, Math.abs(e.py - from.py));
          if (from.moved > TAP_MOVE) { wanted = from.scroll - (e.py - from.py); host.repaint(); }
          if (e.phase === 'end') { if (from.moved <= TAP_MOVE) onTap(); from = null; }
        }
      },
    });
  }

  function drawItem(ctx, ui, it, ox, oy, view) {
    const x = ox + (it.x ?? 0);
    const y = oy + it.y;
    switch (it.kind) {
      case 'text': {
        ctx.save();
        ctx.font = it.font;
        ctx.fillStyle = it.color;
        ctx.textBaseline = 'alphabetic';
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${it.spacing}px`;
        const ascent = it.lh * 0.74;
        if (it.mark) {
          ctx.fillStyle = COLORS.gold;
          ctx.fillText(it.mark, x - 40, y + ascent);
          ctx.fillStyle = it.color;
        }
        if (it.key === 'quote') { ctx.fillStyle = COLORS.gold; ctx.fillRect(x - 24, y + 4, 4, it.h - 8); ctx.fillStyle = it.color; }
        it.lines.forEach((line, i) => ctx.fillText(line, x, y + ascent + i * it.lh));
        ctx.restore();
        break;
      }
      case 'rule':
        ui.divider(ox, y, view.colW);
        break;
      case 'link': {
        const id = `rd-link-${it.href}`;
        ui.button(id, ox, y, view.colW, it.h, it.text, null, { size: 28 });
        ctx.save();
        ctx.fillStyle = COLORS.gold;
        ctx.font = `600 34px ${FONT.sans}`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('›', ox + view.colW - 26, y + it.h / 2 + 1);
        ctx.restore();
        view.hit(id, ox, y, view.colW, it.h, () => host.open(it.href));
        break;
      }
      case 'chips':
        for (const c of it.chips) {
          const id = `rd-chip-${c.href}`;
          const lit = ui.isHover(id);
          ctx.save();
          roundRect(ctx, ox + c.x, y, c.w, it.h, it.h / 2);
          ctx.fillStyle = lit ? 'rgba(232,185,100,0.28)' : 'rgba(201,163,106,0.12)';
          ctx.fill();
          ctx.lineWidth = lit ? 3 : 2;
          ctx.strokeStyle = lit ? COLORS.bright : COLORS.gold;
          ctx.stroke();
          ctx.font = STYLE.chip.font;
          ctx.fillStyle = lit ? COLORS.bright : COLORS.cream;
          ctx.textBaseline = 'middle';
          ctx.fillText(c.text.length > 40 ? `${c.text.slice(0, 39)}…` : c.text, ox + c.x + STYLE.chip.padX, y + it.h / 2 + 1);
          ctx.restore();
          view.hit(id, ox + c.x, y, c.w, it.h, () => host.open(c.href));
        }
        break;
      case 'card': {
        const s = it.style;
        const id = `rd-card-${it.href}`;
        const lit = ui.isHover(id);
        ctx.save();
        roundRect(ctx, ox, y, view.colW, it.h, 22);
        ctx.fillStyle = lit ? 'rgba(64,62,58,0.78)' : 'rgba(40,42,48,0.55)';
        ctx.fill();
        if (lit) { ctx.shadowColor = 'rgba(240,165,48,0.7)'; ctx.shadowBlur = 14; }
        ctx.lineWidth = lit ? 3 : 2;
        ctx.strokeStyle = lit ? COLORS.bright : 'rgba(232,185,100,0.55)';
        ctx.stroke();
        ctx.shadowBlur = 0;
        let ty = y + s.pad;
        ctx.textBaseline = 'alphabetic';
        if (it.eyebrow.length) {
          ctx.font = s.eyebrowFont;
          ctx.fillStyle = COLORS.gold;
          if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
          it.eyebrow.forEach((l) => { ctx.fillText(l, ox + s.pad, ty + s.eyebrowLh * 0.74); ty += s.eyebrowLh; });
          if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        }
        ctx.font = s.titleFont;
        ctx.fillStyle = COLORS.bright;
        it.title.forEach((l) => { ctx.fillText(l, ox + s.pad, ty + s.titleLh * 0.74); ty += s.titleLh; });
        if (it.body.length) {
          ty += 6;
          ctx.font = s.textFont;
          ctx.fillStyle = COLORS.white;
          it.body.forEach((l) => { ctx.fillText(l, ox + s.pad, ty + s.textLh * 0.74); ty += s.textLh; });
        }
        ctx.font = `600 44px ${FONT.sans}`;
        ctx.fillStyle = COLORS.gold;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('›', ox + view.colW - 26, y + it.h / 2);
        ctx.restore();
        view.hit(id, ox, y, view.colW, it.h, () => host.open(it.href));
        break;
      }
      case 'img': {
        const bmp = pictures.get(it.src);
        if (bmp === undefined) loadPicture(it.src);
        ctx.save();
        roundRect(ctx, ox, y, view.colW, it.h, 16);
        ctx.clip();
        ctx.fillStyle = 'rgba(24,26,30,0.6)';
        ctx.fillRect(ox, y, view.colW, it.h);
        if (bmp && bmp !== 'loading' && bmp !== 'failed') {
          const s = Math.min(view.colW / bmp.width, it.h / bmp.height);
          const w = bmp.width * s, h = bmp.height * s;
          ctx.drawImage(bmp, ox + (view.colW - w) / 2, y + (it.h - h) / 2, w, h);
        } else {
          ctx.fillStyle = COLORS.muted;
          ctx.font = `24px ${FONT.sans}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(bmp === 'failed' ? 'The picture could not be loaded' : 'Loading the picture…', ox + view.colW / 2, y + it.h / 2);
        }
        ctx.restore();
        break;
      }
      case 'table': {
        let ty = y;
        const s = it.style;
        it.rows.forEach((row, ri) => {
          if (row.head) { ctx.save(); ctx.fillStyle = 'rgba(232,185,100,0.16)'; roundRect(ctx, ox, ty, view.colW, row.h, 10); ctx.fill(); ctx.restore(); }
          else if (ri % 2 === 0) { ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(ox, ty, view.colW, row.h); ctx.restore(); }
          ctx.save();
          ctx.font = row.head ? s.headFont : s.font;
          ctx.fillStyle = row.head ? COLORS.bright : COLORS.white;
          ctx.textBaseline = 'alphabetic';
          row.cells.forEach((lines, ci) => {
            lines.forEach((l, li) => ctx.fillText(l, ox + ci * (it.colW + it.gap) + s.pad, ty + s.pad + s.lh * 0.74 + li * s.lh));
          });
          ctx.restore();
          ty += row.h;
        });
        break;
      }
      default: break;
    }
  }

  function drawFrame(ctx, ui, area, lines) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach(({ text, font, color }, i) => {
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.fillText(text, area.x + area.w / 2, area.y + area.h / 2 - 60 + i * 52);
    });
    ctx.restore();
  }

  const view = {
    get title() { return page?.title ?? (state === 'error' ? 'This page' : 'Loading…'); },
    get subtitle() { return `${url.hostname}${url.pathname === '/' ? '' : url.pathname}`; },
    get ready() { return state === 'ready'; },
    get failed() { return state === 'error'; },
    get scrollTop() { return scroll; },
    scrollBy(dy) { wanted += dy; host.repaint(); },
    scroll(d) { wanted += d * host.area.h * 0.45; },
    draw(ctx, ui) {
      const { area } = host;
      if (state === 'loading') { drawFrame(ctx, ui, area, [{ text: 'Opening the page…', font: `34px ${FONT.serif}`, color: COLORS.muted }]); return; }
      if (state === 'error') {
        drawFrame(ctx, ui, area, [
          { text: 'This page did not open here.', font: `40px ${FONT.serif}`, color: COLORS.bright },
          { text: failure, font: `26px ${FONT.sans}`, color: COLORS.muted },
        ]);
        return;
      }
      const colW = Math.min(COLUMN, area.w - 60);
      ensureLayout(ctx, colW - 0);
      const max = Math.max(0, laid.height - area.h + 24);
      scroll = clamp(wanted, max);
      wanted = scroll;
      const ox = area.x + (area.w - colW) / 2;
      const top = area.y - scroll;
      // a press anywhere on the page that is not on something to tap drags the page
      tappable('rd-page', area.x, area.y, area.w, area.h, () => {});
      const visible = (it) => top + it.y + it.h >= area.y && top + it.y <= area.y + area.h;
      ctx.save();
      ctx.beginPath();
      ctx.rect(area.x, area.y, area.w, area.h);
      ctx.clip();
      const v = {
        colW,
        hit: (id, x, y, w, h, onTap) => {
          // only the part of a thing that is on the panel can be tapped
          const y0 = Math.max(y, area.y), y1 = Math.min(y + h, area.y + area.h);
          if (y1 > y0) tappable(id, x, y0, w, y1 - y0, onTap);
        },
      };
      for (const it of laid.items) if (visible(it)) drawItem(ctx, ui, it, ox, top, v);
      ctx.restore();
      if (max > 0) { // where you are on the page
        const trackH = area.h - 20;
        const knobH = Math.max(60, trackH * (area.h / laid.height));
        const knobY = area.y + 10 + (trackH - knobH) * (scroll / max);
        ctx.save();
        roundRect(ctx, area.x + area.w - 14, area.y + 10, 8, trackH, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fill();
        roundRect(ctx, area.x + area.w - 14, knobY, 8, knobH, 4);
        ctx.fillStyle = 'rgba(232,185,100,0.7)';
        ctx.fill();
        ctx.restore();
      }
    },
    destroy() { for (const b of pictures.values()) b?.close?.(); pictures.clear(); },
  };
  return view;
}
