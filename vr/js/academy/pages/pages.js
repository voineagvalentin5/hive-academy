// The page layer of the HUD: the lab's web pages, shown on the centre stage without leaving the VR session.
//
// Opening a page the old way meant the Quest Browser: a separate window, so the immersive session ended first. Here a page is a "view"
// the stage draws, and a stack of views gives Back. A view is one of
//   an adapter  a floating-panel version of one page's own interactive (a lab), built on that page's own logic (adapters.js), or
//   the reader  the page's words, pictures and links (reader.js), for every other page of the lab's sites.
// A link to anything outside the lab's sites asks before it takes you out of VR, and a link to the HUD itself goes to the Hub.
//
// modules.js owns the stage and calls in: createPages(...) gives draw/scroll/step/update for the 'page' module and open() for buttons.

import { COLORS, FONT, roundRect } from '../ui.js';
import { createReader } from './reader.js';
import { ACADEMY, canOpenInVr, hasOwnScene, resolve } from './router.js';

const TOOLBAR = { h: 76, gap: 16, bottom: 36 };
const MAX_STACK = 12;

export function createPages({ stage, sounds, repaint, show, leave, handoff, walkFor = () => null, fetchImpl = (...a) => globalThis.fetch(...a) }) {
  const ui = stage.ui;
  const stack = []; // the views, oldest first; the last is on stage
  let returnTo = null; // the module that was on stage when the first page opened
  let dirty = false;
  let sincePaint = 0;
  let animating = false;
  let asking = null; // a link to somewhere outside the lab's sites, waiting for a yes: { href, name }

  // The room a view has: the stage's body, less the toolbar under it.
  const area = { x: stage.body.x, y: stage.body.y, w: stage.body.w, h: stage.H - TOOLBAR.bottom - TOOLBAR.h - TOOLBAR.gap - stage.body.y };
  const toolbarY = stage.H - TOOLBAR.bottom - TOOLBAR.h;

  const storageFor = (id) => ({
    get(key, fallback = null) {
      try { const v = globalThis.localStorage?.getItem(`academy.page.${id}.${key}`); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
    },
    set(key, value) {
      try { globalThis.localStorage?.setItem(`academy.page.${id}.${key}`, JSON.stringify(value)); } catch { /* private mode: nothing is kept */ }
    },
  });

  function makeHost(entry) {
    return {
      W: stage.W, H: stage.H, area, ui, ctx: stage.ctx, colors: COLORS, fonts: FONT,
      id: entry.id,
      fetch: (u, o) => fetchImpl(u, o),
      repaint() { dirty = true; },
      animate(on) { animating = Boolean(on); },
      open: (href) => open(href),
      back, close,
      sound: {
        select: () => sounds.select?.(), success: () => sounds.success?.(), wrong: () => sounds.wrong?.(), turn: () => sounds.turn?.(),
      },
      storage: storageFor(entry.id),
      now: () => performance.now(),
      reducedMotion: () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches),
    };
  }

  async function loadAdapter(entry, adapter) {
    try {
      const mod = await adapter.load();
      if (entry.dead) return;
      entry.view = await (mod.default ?? mod).create(entry.host);
    } catch (err) {
      if (entry.dead) return;
      // A lab that fails to start is still a page: read it instead.
      console.warn(`Academy page ${entry.id} did not start (${err?.message ?? err}); showing it in the reader.`);
      entry.view = createReader({ url: entry.url, host: entry.host });
    }
    entry.host.repaint();
  }

  function makeEntry(r) {
    const entry = { id: r.kind === 'adapter' ? r.adapter.id : `reader:${r.url.pathname}`, url: r.url, kind: r.kind, view: null, host: null, dead: false };
    entry.host = makeHost(entry);
    if (r.kind === 'reader') entry.view = createReader({ url: r.url, host: entry.host });
    else loadAdapter(entry, r.adapter);
    return entry;
  }

  function dispose(entry) {
    entry.dead = true;
    try { entry.view?.destroy?.(); } catch { /* a view that cannot clean up is gone anyway */ }
  }

  /** Open a page of the lab's sites on the stage. `from` is the module to go back to when the last page is closed. */
  function open(href, { from, name } = {}) {
    const here = stack.at(-1)?.url?.href ?? ACADEMY;
    const r = resolve(href, here);
    if (r.kind === 'external') { asking = { href: String(href), name: name ?? String(href) }; show(); repaint(); return false; }
    if (r.kind === 'hub') { reset(); leave('hub'); return true; }
    if (!stack.length && from !== undefined) returnTo = from;
    if (stack.at(-1)?.url.href === r.url.href) { show(); repaint(); return true; }
    stack.push(makeEntry(r));
    while (stack.length > MAX_STACK) dispose(stack.shift());
    animating = false;
    show();
    repaint();
    return true;
  }

  function back() {
    sounds.back?.();
    if (asking) { asking = null; repaint(); return; }
    const gone = stack.pop();
    if (gone) dispose(gone);
    animating = false;
    if (stack.length) { repaint(); return; }
    const to = returnTo;
    returnTo = null;
    leave(to);
  }

  function close() {
    while (stack.length) dispose(stack.pop());
    asking = null;
    animating = false;
    const to = returnTo;
    returnTo = null;
    leave(to);
  }

  // Drop every view without going anywhere: another module has taken the stage.
  function reset() {
    while (stack.length) dispose(stack.pop());
    asking = null;
    animating = false;
    returnTo = null;
  }

  function leaveVr(href, name) {
    asking = null;
    handoff.here({ name: name ?? href, url: href });
  }

  function drawToolbar(ctx, entry) {
    const x0 = stage.body.x;
    ui.button('pg-back', x0, toolbarY, 290, TOOLBAR.h, stack.length > 1 ? '← Back' : '← Close', back, { size: 28 });
    ui.button('pg-home', x0 + 306, toolbarY, 400, TOOLBAR.h, 'The Academy site', () => open(ACADEMY), { size: 26 });
    const scene = hasOwnScene(entry.url);
    const label = scene ? 'Its VR scene: opens in the Quest Browser' : 'Open in the Quest Browser (leaves VR)';
    // A lesson whose model can be walked through here: the walk is offered first, in this same session (scenes/).
    const walk = walkFor(entry.url);
    const w = walk ? 560 : 620;
    if (walk) ui.button('pg-walk', x0 + stage.body.w - w - 16 - 330, toolbarY, 330, TOOLBAR.h, walk.label, walk.run, { size: 26, active: true });
    ui.button('pg-quest', x0 + stage.body.w - w, toolbarY, w, TOOLBAR.h, label, () => { asking = { href: entry.url.href, name: entry.view?.title ?? entry.url.hostname, own: true }; repaint(); }, { size: 24, active: scene });
  }

  function drawAsk(ctx) {
    const { W, H } = stage;
    ui.region('pg-scrim', 0, 0, W, H, () => {});
    ctx.save();
    ctx.fillStyle = 'rgba(10,12,16,0.72)';
    ctx.fillRect(0, 0, W, H);
    const w = 1160, h = 460, x = (W - w) / 2, y = (H - h) / 2;
    roundRect(ctx, x, y, w, h, 34);
    ctx.fillStyle = '#3c3f46';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COLORS.gold;
    ctx.stroke();
    ctx.restore();
    const own = asking.own;
    ui.text(own ? 'Leave VR to open this page?' : 'That page is outside the lab’s sites.', x + 56, y + 92, { font: `600 44px ${FONT.serif}`, color: COLORS.bright, maxWidth: w - 112 });
    let host = asking.href;
    try { host = new URL(asking.href).host; } catch { /* shown as it is */ }
    ui.para(own
      ? 'The Quest Browser is a separate window, so this VR session ends first. Press Back there to return to the Academy.'
      : `It is ${host}. The Quest Browser is a separate window, so this VR session ends first. Press Back there to return to the Academy.`, x + 56, y + 148, w - 112, { font: `28px ${FONT.sans}`, lineHeight: 40, maxLines: 4 });
    ui.button('pg-stay', x + 56, y + h - 140, 440, 84, 'Stay in VR', () => { asking = null; if (stack.length) repaint(); else leave(returnTo); }, { active: true, size: 30 });
    ui.button('pg-leave', x + w - 56 - 560, y + h - 140, 560, 84, 'Open in the Quest Browser', () => leaveVr(asking.href, asking.name), { size: 30 });
  }

  return {
    open,
    back,
    close,
    reset,
    get active() { return stack.length > 0 || asking !== null; },
    get depth() { return stack.length; },
    get current() { return stack.at(-1) ?? null; },
    canOpen: (href) => canOpenInVr(href, stack.at(-1)?.url?.href ?? ACADEMY),
    title() { const e = stack.at(-1); return e?.view?.title ?? (asking ? 'Another site' : 'Opening…'); },
    subtitle() { const e = stack.at(-1); return e?.view?.subtitle ?? e?.url?.hostname ?? ''; },
    draw(ctx) {
      const entry = stack.at(-1);
      if (entry) {
        if (entry.view) entry.view.draw(ctx, ui);
        else {
          ctx.save();
          ctx.font = `34px ${FONT.serif}`;
          ctx.fillStyle = COLORS.muted;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Opening the page…', area.x + area.w / 2, area.y + area.h / 2);
          ctx.restore();
        }
        drawToolbar(ctx, entry);
      }
      if (asking) drawAsk(ctx);
    },
    scroll(d) { const v = stack.at(-1)?.view; if (v?.scroll) { v.scroll(d); return true; } return false; },
    step(d) { const v = stack.at(-1)?.view; if (v?.step) { v.step(d); return true; } return false; },
    // Called every frame. Drawing is gathered: a view says it needs a redraw and the panel is painted at most about 30 times a second.
    update(dt) {
      stack.at(-1)?.view?.update?.(dt);
      sincePaint += dt;
      if (animating) dirty = true;
      if (dirty && sincePaint >= 1 / 30) {
        dirty = false;
        sincePaint = 0;
        repaint();
      }
    },
  };
}
