// The Hive Academy's centre stage: one module per navigation entry, plus the
// notices, inbox and subject panels. Each draws into the stage canvas and
// registers its buttons as it draws; the Atlas and Hive Forge also put a 3D
// object in front of the stage.

import * as THREE from 'three';
import {
  NAV, SUBJECTS, SUBJECT_PAGES, LESSONS, TIMELINE, PLACES, WORDS, APPS, BRAND, WORLDS,
  lessonsFor, subjectById, lightById, lightsOf, lightFor,
} from './content.js';
import { placesFor, hasComb } from './state.js';
import { LAYER } from './hud.js';
import { questNote } from './site.js';
import { COLORS, FONT, roundRect, spaced, wrapText, fitText } from './ui.js';
import { timeAgo } from '../panel-text.js';
import { createPages } from './pages/pages.js';
import { ACADEMY } from './pages/router.js';
import { drawScenePanel } from './scenes/panel.js';

const SMALL = `600 22px ${FONT.sans}`;
const BODY = `28px ${FONT.sans}`;

export function createModules({ state, hud, stage, openApp, sense, sounds, site, handoff, scenes }) {
  const { W, H } = stage;
  let current = null;
  const view = {
    hub: { briefing: false, page: 0, confirmReset: 0 },
    quests: { selected: null, scroll: 0 },
    archives: { subject: null, lesson: null },
    atlas: { selected: null, all: false },
    rosetta: { word: WORDS[0].id },
    forge: { history: [] },
    chronos: { selected: null, focusOnly: false },
    inbox: { selected: null },
    codex: { selected: 'astra', page: 0 },
    site: { message: null },
  };
  // Progress changes repaint the stage, so nothing that changes progress may
  // run while it is painting: "you have now read this" waits until after.
  const later = (fn) => queueMicrotask(fn);
  const objects = new THREE.Group(); // module 3D content, in front of the stage
  hud.stageAnchor.add(objects);
  const targets = [];

  // --- drawing helpers ----------------------------------------------------------
  function label(ui, text, x, y) {
    ui.text(text.toUpperCase(), x, y, { font: SMALL, color: COLORS.muted, spacing: 3 });
  }
  function bar(ctx, x, y, w, h, fraction) {
    ctx.save();
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = COLORS.raised;
    ctx.fill();
    if (fraction > 0) {
      roundRect(ctx, x, y, Math.max(h, w * Math.min(1, fraction)), h, h / 2);
      ctx.fillStyle = COLORS.gold;
      ctx.fill();
    }
    ctx.restore();
  }
  function hex(ctx, x, y, r, { fill = null, stroke = COLORS.gold, width = 2 } = {}) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
    ctx.restore();
  }
  function objectivesList(ui, quest, x, y, w, { size = 28, gap = 58 } = {}) {
    quest.objectives.forEach((o, i) => {
      const cy = y + i * gap;
      ui.check(x + 16, cy - size * 0.35, 15, o.done);
      const progress = o.goal && !o.done ? `   ${o.value}/${o.goal}` : '';
      ui.text(o.text + progress, x + 48, cy, { font: `${size}px ${FONT.sans}`, color: o.done ? COLORS.muted : COLORS.white, maxWidth: w - 52 });
    });
    return y + quest.objectives.length * gap;
  }
  function placeLine(ui, placeId, x, y, w) {
    const p = PLACES[placeId];
    if (!p) return;
    hex(stage.ctx, x + 10, y - 9, 9, { fill: COLORS.gold, stroke: null });
    ui.text(`${p.name} · ${p.region}`, x + 30, y, { font: `26px ${FONT.sans}`, color: COLORS.muted, maxWidth: w - 30 });
  }
  // Sending a page to the paired PC's browser, and telling you how it went.
  async function sendToPc(item) {
    view.site.message = `Sending ${item.name} to your PC…`;
    repaint();
    const result = await handoff.toPc(item);
    view.site.message = result.ok ? `Sent to your PC: ${item.name}.` : `Could not send it: ${result.message}`;
    repaint();
    const shown = view.site.message;
    setTimeout(() => { if (view.site.message === shown) { view.site.message = null; repaint(); } }, 6000);
  }
  // What opening an item means on a Quest, and the two ways to do it.
  // A page of the lab's sites opens right here, in the session (the page layer, pages/); the Quest Browser is only for what cannot.
  const inVr = (item) => item.platform !== 'windows' && pages.canOpen(item.url);
  // An app opens here too when it is a page of the lab's sites; the old way (out of VR) stays for a Windows app or anything else.
  function openAppHere(app) {
    if (app?.url && app.platform !== 'windows' && pages.canOpen(app.url)) { pages.open(app.url, { from: current, name: app.name }); sounds.select(); return; }
    openApp(app);
  }
  const openSite = (path, name) => { pages.open(new URL(path, ACADEMY).href, { from: current, name }); sounds.select(); };
  function openItem(item) {
    if (inVr(item)) { pages.open(item.url, { from: current, name: item.name }); sounds.select(); return; }
    handoff.here(item);
  }
  function siteActions(ui, item, x, y, w, id, { noteLines = 3 } = {}) {
    const paired = handoff.canSendToPc();
    const note = questNote(item, { paired, inVr: inVr(item), hasPc: handoff.hasPc() });
    ui.text('ON YOUR QUEST', x, y, { font: SMALL, color: COLORS.muted, spacing: 3 });
    ui.para(note.lines.join(' '), x, y + 38, w, { font: `24px ${FONT.sans}`, color: COLORS.white, lineHeight: 33, maxLines: noteLines });
    return note;
  }
  function siteButtons(ui, item, x, y, w, id, { stacked = true } = {}) {
    const paired = handoff.canSendToPc();
    const hasPc = handoff.hasPc(); // false on a published copy, which has no PC behind it: then the one button is all there is
    const windows = item.platform === 'windows';
    const bw = stacked || !hasPc ? w : (w - 20) / 2;
    const label = windows ? 'Open the page here' : inVr(item) ? 'Open here in VR' : 'Open in the Quest Browser';
    ui.button(`${id}-open`, x, y, bw, 66, label, () => openItem(item), { active: !windows, size: 24 });
    if (!hasPc) return;
    ui.button(`${id}-pc`, stacked ? x : x + bw + 20, stacked ? y + 80 : y, bw, 66, 'Send to my PC', () => sendToPc(item), { active: windows && paired, disabled: !paired, size: 24 });
    const below = (stacked ? y + 80 + 66 : y + 66) + 34;
    if (view.site.message) ui.text(view.site.message, x, below, { font: `22px ${FONT.sans}`, color: COLORS.bright, maxWidth: w });
    else if (!paired) ui.text('Pair with COMBCORE on your PC to turn this on.', x, below, { font: `20px ${FONT.sans}`, color: COLORS.muted, maxWidth: w });
  }
  function appCard(ui, app, x, y, w, id) {
    const item = site.find(app.id) ?? { ...app, platform: 'web', tagline: app.subtitle };
    const ctx = stage.ctx;
    ctx.save();
    roundRect(ctx, x, y, w, 330, 22);
    ctx.fillStyle = 'rgba(40,42,48,0.55)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(232,185,100,0.55)';
    ctx.stroke();
    ctx.restore();
    hex(ctx, x + 70, y + 78, 40, { stroke: COLORS.bright, width: 3 });
    ui.text(item.name, x + 140, y + 92, { font: `600 44px ${FONT.serif}`, color: COLORS.bright, maxWidth: w - 170 });
    ui.text(item.tagline || app.subtitle, x + 140, y + 136, { font: `26px ${FONT.sans}`, color: COLORS.white, maxWidth: w - 170 });
    ui.text(item.url.replace(/^https:\/\//, '').replace(/\/$/, ''), x + 140, y + 172, { font: `22px ${FONT.sans}`, color: COLORS.muted, maxWidth: w - 170 });
    siteActions(ui, item, x + 30, y + 206, w - 60, id, { noteLines: 2 });
    siteButtons(ui, item, x + 30, y + 244, w - 60, id, { stacked: false });
  }

  // --- HUB -------------------------------------------------------------------------
  const BRIEFING = [
    {
      title: 'Welcome to the Discovery Hub',
      lines: [
        'This is your Hive Academy HUD. Everything around the edge of your view is live.',
        'Navigation, on the left, opens every part of the Academy.',
        'Your current quest, on the right, ticks itself off as you go.',
        'The subject bar below chooses what you study. The globe and the compass sit in the lower corners.',
      ],
    },
    {
      title: 'How to choose',
      lines: [
        'Point with a controller and pull the trigger, or pinch with your fingers.',
        'Push the thumbstick sideways to step along the subject bar; point here and push it to scroll.',
        'The compass recentres the HUD in front of you. B or Y closes this panel.',
        'On a computer: click, drag to look around, arrow keys for the subject bar, Esc to close.',
      ],
    },
    {
      title: 'Your first quest',
      lines: [
        'The Foundations: finish this briefing, explore four sections of the Hub, then choose a subject path on the bar.',
        'Every lesson, knowledge check and place you visit earns XP toward your next rank.',
        'Hive Astra, ERO and Rosetta Logos are Codex Hive apps; they open from the navigation panel.',
      ],
    },
  ];
  function drawBriefing(ctx, ui) {
    const v = view.hub;
    const page = BRIEFING[v.page];
    label(ui, `Welcome briefing · ${v.page + 1} of ${BRIEFING.length}`, 64, 230);
    ui.text(page.title, 64, 300, { font: `52px ${FONT.serif}`, color: COLORS.bright, maxWidth: W - 128 });
    let y = 390;
    for (const line of page.lines) {
      hex(ctx, 86, y - 10, 11, { fill: COLORS.gold, stroke: null });
      y = ui.para(line, 120, y, W - 220, { font: `32px ${FONT.sans}`, lineHeight: 46 }) + 26;
    }
    BRIEFING.forEach((_, i) => hex(ctx, W / 2 - 40 + i * 40, H - 92, 10, { fill: i === v.page ? COLORS.bright : null, stroke: COLORS.gold }));
    if (v.page > 0) ui.button('brief-back', 64, H - 130, 260, 72, 'Back', () => { v.page -= 1; repaint(); });
    const last = v.page === BRIEFING.length - 1;
    ui.button('brief-next', W - 64 - 300, H - 130, 300, 72, last ? 'Begin' : 'Next', () => {
      if (!last) { v.page += 1; repaint(); return; }
      v.briefing = false;
      v.page = 0;
      state.finishBriefing();
      sounds.success();
      repaint();
    }, { active: true });
  }
  function drawHub(ctx, ui) {
    const v = view.hub;
    if (!state.data.briefed || v.briefing) return drawBriefing(ctx, ui);
    const L = state.level();
    label(ui, 'You', 64, 230);
    ui.text(`${L.rank} · Level ${L.level}`, 64, 292, { font: `48px ${FONT.serif}`, color: COLORS.bright });
    bar(ctx, 64, 318, 640, 20, L.fraction);
    ui.text(L.to === null ? `${L.xp} XP · the highest level` : `${L.xp} XP · ${L.to - L.xp} XP to level ${L.level + 1}`, 64, 380, { font: `26px ${FONT.sans}`, color: COLORS.muted });
    label(ui, 'Your paths', 64, 450);
    const paths = state.data.paths.map((id) => subjectById(id).name);
    ui.para(paths.length ? paths.join(' · ') : 'None yet. Choose a subject on the bar below and take it as your path.', 64, 494, 640, { font: BODY, lineHeight: 40, maxLines: 3 });
    label(ui, 'Location', 64, 620);
    ui.text(PLACES[state.data.location]?.name ?? BRAND.hub, 64, 664, { font: `32px ${FONT.sans}`, color: COLORS.white });
    ui.button('hub-quests', 64, 700, 420, 64, 'Open the quest log', () => open('quests'), { size: 28 });
    ui.button('hub-briefing', 64, 774, 420, 64, 'Replay the briefing', () => { v.briefing = true; v.page = 0; repaint(); }, { size: 28 });
    ui.button('hub-codex', 64, 848, 420, 64, 'Codex Hive Labs', () => showSite(null), { size: 26 });
    ui.button('hub-site', 64, 922, 420, 64, 'The Academy site, in VR', () => openSite('/', 'The Academy site'), { size: 26, active: true });

    const q = state.trackedView();
    label(ui, 'Current quest', 780, 230);
    ui.text(q.title, 780, 290, { font: `44px ${FONT.serif}`, color: COLORS.white, maxWidth: W - 860 });
    objectivesList(ui, q, 780, 356, W - 860);

    label(ui, 'Settings', 780, 548);
    const s = state.settings();
    const row = (title, y, options, key, current = s[key]) => {
      ui.text(title, 780, y + 44, { font: `28px ${FONT.sans}`, color: COLORS.white });
      options.forEach(([value, text], i) => {
        ui.button(`set-${key}-${value}`, 1060 + i * 225, y, 210, 64, text, () => { state.setSetting(key, value); sounds.select(); }, { active: current === value, size: 26 });
      });
    };
    row('HUD size', 580, [['compact', 'Compact'], ['standard', 'Standard'], ['large', 'Large']], 'size');
    row('Follow my view', 652, [[true, 'On'], [false, 'Off']], 'follow');
    row('Sounds', 724, [[true, 'On'], [false, 'Off']], 'sound');
    // World: there are too many places for a row of buttons, so the arrows step through them in the order of the list.
    const at = Math.max(0, WORLDS.findIndex((w) => w.id === s.world));
    const stepWorld = (d) => { state.setSetting('world', WORLDS[(at + d + WORLDS.length) % WORLDS.length].id); sounds.select(); };
    ui.text('World', 780, 796 + 44, { font: `28px ${FONT.sans}`, color: COLORS.white });
    ui.button('set-world-prev', 1060, 796, 72, 64, '◀', () => stepWorld(-1), { size: 26 });
    ui.button('set-world-name', 1140, 796, 508, 64, WORLDS[at].name, () => stepWorld(1), { active: s.world !== 'hub', size: 24 });
    ui.button('set-world-next', 1656, 796, 72, 64, '▶', () => stepWorld(1), { size: 26 });
    const worldLights = lightsOf(s.world); // some places come in more than one light: the Pont du Gard, Giza, ...
    const hasLights = worldLights.length > 1;
    if (hasLights) row('Light', 868, worldLights.map((id) => [id, lightById(id).name]), 'light', lightFor(s.world, s.light));
    const confirming = performance.now() - v.confirmReset < 4000;
    ui.button('hub-reset', 780, hasLights ? 956 : 884, 470, 64, confirming ? 'Press again to start over' : 'Start over', () => {
      if (performance.now() - v.confirmReset < 4000) {
        v.confirmReset = 0;
        state.reset();
        sounds.back();
      } else {
        v.confirmReset = performance.now();
        setTimeout(repaint, 4100);
      }
      repaint();
    }, { size: 26 });
  }

  // --- QUESTS ------------------------------------------------------------------------
  function questRows() {
    const all = state.questList();
    const rows = all.filter((q) => q.status !== 'locked' || !q.subject);
    const lockedPaths = all.filter((q) => q.status === 'locked' && q.subject).length;
    return { rows, lockedPaths };
  }
  function drawQuests(ctx, ui) {
    const v = view.quests;
    const { rows, lockedPaths } = questRows();
    if (!v.selected || !rows.some((r) => r.id === v.selected)) v.selected = state.data.tracked;
    const per = 8;
    v.scroll = Math.max(0, Math.min(v.scroll, Math.max(0, rows.length - per)));
    rows.slice(v.scroll, v.scroll + per).forEach((q, i) => {
      const y = 196 + i * 92;
      ui.row(`q-${q.id}`, 56, y, 660, 82, () => { v.selected = q.id; sounds.select(); repaint(); }, { selected: v.selected === q.id });
      const color = q.status === 'done' ? COLORS.good : q.status === 'locked' ? '#5d6b77' : COLORS.bright;
      hex(ctx, 96, y + 41, 16, { fill: q.status === 'done' ? color : null, stroke: color, width: 3 });
      ui.text(q.title, 132, y + 38, { font: `30px ${FONT.sans}`, color: q.status === 'locked' ? COLORS.muted : COLORS.white, maxWidth: 440 });
      const tag = q.tracked ? 'TRACKING' : q.status === 'done' ? 'COMPLETE' : q.status === 'locked' ? 'LOCKED' : 'ACTIVE';
      ui.text(tag, 132, y + 68, { font: `600 19px ${FONT.sans}`, color: q.tracked ? COLORS.bright : COLORS.muted, spacing: 2 });
    });
    if (rows.length > per) {
      ui.button('q-up', 560, 200 + per * 92 - 4, 70, 56, '▲', () => { v.scroll -= 1; repaint(); }, { disabled: v.scroll === 0, size: 24 });
      ui.button('q-down', 640, 200 + per * 92 - 4, 70, 56, '▼', () => { v.scroll += 1; repaint(); }, { disabled: v.scroll >= rows.length - per, size: 24 });
    }
    if (lockedPaths) ui.para(`${lockedPaths} subject paths wait on the bar: choose a subject to begin its path.`, 64, H - 60, 480, { font: `22px ${FONT.sans}`, color: COLORS.muted, lineHeight: 30, maxLines: 2 });

    const q = state.questView(v.selected);
    if (!q) return;
    const x = 780, w = W - 860;
    ui.text(q.title, x, 254, { font: `50px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    const tag = q.status === 'done' ? 'COMPLETE' : q.status === 'locked' ? 'LOCKED' : 'ACTIVE';
    const tw = ui.chip(tag, x, 280, { color: q.status === 'done' ? COLORS.good : COLORS.gold });
    ui.chip(`+${q.reward} XP`, x + tw + 14, 280, { color: COLORS.bright });
    let y = ui.para(q.desc, x, 370, w, { font: `30px ${FONT.sans}`, color: COLORS.white, lineHeight: 42, maxLines: 3 }) + 24;
    label(ui, 'Objectives', x, y);
    y = objectivesList(ui, q, x, y + 56, w);
    const hint = q.objectives.find((o) => !o.done && o.hint)?.hint;
    if (q.status === 'locked') y = ui.para(q.lockedHint, x, y + 16, w, { font: `26px ${FONT.sans}`, color: COLORS.muted, lineHeight: 36 });
    else if (hint) y = ui.para(hint, x, y + 16, w, { font: `26px ${FONT.sans}`, color: COLORS.muted, lineHeight: 36 });
    if (q.status === 'active') {
      ui.button('q-track', x, H - 130, 380, 72, q.tracked ? 'Tracking on your HUD' : 'Track on my HUD', () => { state.track(q.id); sounds.select(); }, { active: q.tracked });
    }
    if (q.subject && q.status !== 'locked') {
      ui.button('q-lessons', x + 400, H - 130, 340, 72, 'Open its lessons', () => { focus(q.subject); open('archives'); });
    }
  }

  // --- ARCHIVES ------------------------------------------------------------------------
  function focus(subjectId) {
    state.focus(subjectId);
    hud.focusSubject(subjectId);
  }
  function drawArchives(ctx, ui) {
    const v = view.archives;
    const subject = subjectById(state.data.focus);
    const lessons = lessonsFor(subject.id);
    if (!lessons.some((l) => l.id === v.lesson)) v.lesson = lessons[0].id;
    const step = (d) => {
      const i = SUBJECTS.indexOf(subject);
      focus(SUBJECTS[(i + d + SUBJECTS.length) % SUBJECTS.length].id);
      sounds.turn();
    };
    ui.button('ar-prev', 56, 186, 70, 70, '◀', () => step(-1), { size: 26 });
    ui.text(subject.name, 391, 236, { font: `40px ${FONT.serif}`, color: COLORS.bright, align: 'center', maxWidth: 380 });
    ui.button('ar-next', 656, 186, 70, 70, '▶', () => step(1), { size: 26 });
    // Up to five lessons fit at full height, up to seven in shorter rows. History has nine: a row is one line, with its mark at the end.
    const compact = lessons.length > 5;
    const tight = lessons.length > 7;
    const pitch = tight ? 72 : compact ? 92 : 128;
    lessons.forEach((l, i) => {
      const y = 284 + i * pitch;
      const progress = state.data.lessons[l.id];
      ui.row(`ar-${l.id}`, 56, y, 670, tight ? 64 : compact ? 80 : 116, () => { v.lesson = l.id; state.readLesson(l.id); sounds.select(); repaint(); }, { selected: v.lesson === l.id });
      if (tight) {
        const mark = progress?.passed ? 'PASSED' : progress?.read ? 'READ' : null;
        ui.text(l.title, 84, y + 42, { font: `28px ${FONT.sans}`, color: COLORS.white, maxWidth: mark ? 460 : 610 });
        if (mark) ui.chip(mark, mark === 'READ' ? 626 : 594, y + 17, { color: mark === 'READ' ? COLORS.good : COLORS.bright, size: 18 });
        return;
      }
      ui.text(l.title, 84, y + (compact ? 34 : 48), { font: `${compact ? 28 : 30}px ${FONT.sans}`, color: COLORS.white, maxWidth: 610 });
      let cx = 84;
      if (progress?.read) cx += ui.chip('READ', cx, y + (compact ? 43 : 66), { color: COLORS.good, size: 18 }) + 10;
      if (progress?.passed) ui.chip('CHECK PASSED', cx, y + (compact ? 43 : 66), { color: COLORS.bright, size: 18 });
      else if (!progress?.read) ui.text(l.place ? PLACES[l.place].name : 'Lesson', 84, y + (compact ? 68 : 92), { font: `22px ${FONT.sans}`, color: COLORS.muted });
    });
    if (subject.id === 'scripture') {
      ui.button('ar-scribe', 56, H - 136, 670, 72, 'Read it in Hive Scribe', () => openAppHere(APPS.scribe), { size: 26 });
    } else {
      ui.para(subject.blurb, 64, H - 110, 650, { font: `24px ${FONT.sans}`, color: COLORS.muted, lineHeight: 32, maxLines: 3 });
    }

    const lesson = LESSONS.find((l) => l.id === v.lesson);
    if (!state.data.lessons[lesson.id]?.read) later(() => state.readLesson(lesson.id));
    const x = 790, w = W - 870;
    ui.text(lesson.title, x, 240, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    if (lesson.place) placeLine(ui, lesson.place, x, 286, w);
    let y = ui.para(lesson.text, x, 346, w, { font: `29px ${FONT.sans}`, lineHeight: 41, maxLines: 9 });
    y = Math.max(y + 18, 700);
    label(ui, 'Knowledge check', x, y);
    ui.text(lesson.check.q, x, y + 46, { font: `28px ${FONT.sans}`, color: COLORS.white, maxWidth: w });
    const answered = state.data.lessons[lesson.id]?.answered;
    const ow = (w - 2 * 16) / 3;
    lesson.check.options.forEach((opt, i) => {
      const chosen = answered === i;
      const right = i === lesson.check.answer;
      const shown = answered !== null && answered !== undefined;
      ui.button(`ar-opt-${i}`, x + i * (ow + 16), y + 72, ow, 66, opt, () => {
        const ok = state.answerCheck(lesson.id, i);
        if (ok) sounds.success(); else sounds.wrong();
      }, { active: shown && right, size: 24 });
      if (shown && chosen && !right) {
        stage.ctx.save();
        roundRect(stage.ctx, x + i * (ow + 16), y + 72, ow, 66, 16);
        stage.ctx.lineWidth = 3;
        stage.ctx.strokeStyle = COLORS.bad;
        stage.ctx.stroke();
        stage.ctx.restore();
      }
    });
    // What a lesson can lead to, along the bottom: its place on the Atlas; a place that has a world of its own to stand in (it shows in VR
    // and in the preview; a lesson with an `also` has a second place, like the inside of the Tabernacle's tent, with a button of its
    // own); and its page on the Academy site, read here in VR.
    const acts = [];
    if (lesson.place) acts.push({ id: 'ar-atlas', label: 'Show on the Atlas', short: 'On the Atlas', run: () => showPlace(lesson.place) });
    if (lesson.world) acts.push({ id: 'ar-world', world: lesson.world, label: 'Stand there in VR', short: 'Stand there' });
    if (lesson.also) acts.push({ id: 'ar-world-also', world: lesson.also.world, label: lesson.also.label, short: lesson.also.short });
    // A walk: the lesson's own model at full size, in this same session (scenes/). The HUD stays; the place around you changes.
    if (lesson.walk && scenes) acts.push({ id: 'ar-walk', label: scenes.active && scenes.id === lesson.walk ? 'Back in the scene' : 'Walk there', short: scenes.active && scenes.id === lesson.walk ? 'Back in scene' : 'Walk there', run: () => walkTo(lesson) });
    // A desk: a table to sit at, in this same session (scenes/desk-scene.js). The lesson's own lab, with a tablet to press wedges into.
    if (lesson.desk && scenes) acts.push({ id: 'ar-desk', label: scenes.active && scenes.id === lesson.desk ? 'Back at the desk' : 'Press a tablet', short: scenes.active && scenes.id === lesson.desk ? 'At the desk' : 'Press a tablet', run: () => deskTo(lesson) });
    if (lesson.page) acts.push({ id: 'ar-page', label: 'Read the lesson page', short: 'Lesson page', run: () => openSite(lesson.page, lesson.title) });
    const bw = (w - 16 * (acts.length - 1)) / Math.max(1, acts.length);
    // Four buttons share the row (a lesson with a walk has them): their short labels fit, the long ones do not.
    const crowded = acts.length > 3;
    const size = crowded ? 21 : 24;
    acts.forEach((act, i) => {
      const bx = x + i * (bw + 16);
      const text = crowded ? (act.short ?? act.label) : act.label;
      if (act.world) {
        const standing = state.settings().world === act.world;
        ui.button(act.id, bx, H - 108, bw, 64, standing ? (crowded ? 'Standing there' : 'You are standing there') : text, () => {
          state.setSetting('world', act.world);
          sounds.select();
          repaint();
        }, { active: standing, size });
      } else ui.button(act.id, bx, H - 108, bw, 64, text, act.run, { size });
    });
  }

  // Walk into a lesson's model: the stage becomes the scene's panel at once (it says 'Building the walk…' while the model loads), and
  // leaving brings back the module you came from.
  function walkTo(lesson) {
    sounds.select();
    open('scene');
    if (!(scenes.active && scenes.id === lesson.walk)) scenes.start(lesson.walk, { page: lesson.page, kind: lesson.subject, from: 'archives' }); // leaving lands on the lesson again
  }

  // Sit down at a lesson's desk: the stage becomes the desk's panel at once (it says 'Setting up the desk…' while the modules load).
  function deskTo(lesson) {
    sounds.select();
    open('scene');
    if (!(scenes.active && scenes.id === lesson.desk)) scenes.start(lesson.desk, { from: 'archives' });
  }

  // --- ATLAS (a big globe in front of the stage) --------------------------------------
  function showPlace(id) {
    view.atlas.selected = id;
    view.atlas.all = !placesFor(state.data.focus).includes(id);
    open('atlas');
  }
  const atlas = (() => {
    const g = hud.cloneGlobe();
    const holder = new THREE.Group();
    holder.position.set(-0.3, -0.02, 0.2);
    holder.rotation.x = THREE.MathUtils.degToRad(18);
    const scale = 0.19 / g.radius;
    holder.scale.setScalar(scale);
    holder.add(g.group);
    const pinGeo = new THREE.SphereGeometry(0.04, 12, 10);
    const pinMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.gold), toneMapped: false });
    const pinHot = new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.bright), toneMapped: false, transparent: true });
    const pins = Object.entries(PLACES).map(([id, p]) => {
      const mesh = new THREE.Mesh(pinGeo, pinMat);
      mesh.position.copy(g.latLon(p.lat, p.lon, g.radius * 1.03));
      mesh.userData.hit = {
        kind: 'module',
        onSelect: () => {
          view.atlas.selected = id;
          if (!placesFor(state.data.focus).includes(id)) view.atlas.all = true;
          sounds.select();
          spinTo(id);
          repaint();
        },
        onHover: () => { hoverPin = id; repaint(); },
        onLeave: () => { if (hoverPin === id) { hoverPin = null; repaint(); } },
      };
      g.spin.add(mesh);
      return { id, mesh };
    });
    // Drag anywhere on the globe to spin it.
    const grab = new THREE.Mesh(new THREE.SphereGeometry(g.radius * 1.02, 24, 16), new THREE.MeshBasicMaterial({ visible: false }));
    grab.userData.hit = {
      kind: 'module',
      drag: (dx) => { spin.target += dx * 2.2; spin.angle = spin.target; },
    };
    g.group.add(grab);
    let hoverPin = null;
    const spin = { angle: 0, target: 0 };
    // The longitude facing you at spin 0, given the tilt.
    const local = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(1, 0, 0), -holder.rotation.x);
    const viewLon = THREE.MathUtils.radToDeg(Math.atan2(-local.z, local.x));
    function spinTo(id) {
      const want = THREE.MathUtils.degToRad(viewLon - PLACES[id].lon);
      spin.target = spin.angle + Math.atan2(Math.sin(want - spin.angle), Math.cos(want - spin.angle));
    }
    holder.visible = false;
    objects.add(holder);
    return {
      holder, pins, grab, spinTo,
      get hoverPin() { return hoverPin; },
      update(dt) {
        spin.angle += (spin.target - spin.angle) * (1 - Math.exp(-dt * 3));
        g.spin.rotation.y = spin.angle;
        const sel = view.atlas.selected;
        for (const p of pins) {
          const hot = p.id === sel || p.id === hoverPin;
          p.mesh.material = hot ? pinHot : pinMat;
          p.mesh.scale.setScalar(hot ? 1.6 : state.data.places[p.id] ? 1.15 : 1);
        }
      },
      targets: [...pins.map((p) => p.mesh), grab],
    };
  })();

  function placeStories(id) {
    return [
      ...LESSONS.filter((l) => l.place === id).map((l) => ({ kind: 'Lesson', title: l.title, subject: l.subject })),
      ...TIMELINE.filter((t) => t.place === id).map((t) => ({ kind: t.label, title: t.title, subject: t.subject })),
    ];
  }
  function drawAtlas(ctx, ui) {
    const v = view.atlas;
    const subject = subjectById(state.data.focus);
    const mine = placesFor(subject.id);
    const list = v.all ? Object.keys(PLACES) : mine;
    if (!v.selected || !PLACES[v.selected]) v.selected = state.data.location ?? mine[0];
    const x = 1030, w = W - 1094;
    ui.button('at-mine', x, 186, 330, 60, subject.name, () => { v.all = false; repaint(); }, { active: !v.all, size: 24 });
    ui.button('at-all', x + 346, 186, 300, 60, 'All places', () => { v.all = true; repaint(); }, { active: v.all, size: 24 });
    const per = v.all ? 8 : 7;
    const step = v.all ? 62 : 54;
    list.slice(0, per).forEach((id, i) => {
      const y = 262 + i * step;
      ui.row(`at-${id}`, x - 8, y, w + 16, step - 6, () => { v.selected = id; atlas.spinTo(id); sounds.select(); repaint(); }, { selected: v.selected === id });
      hex(ctx, x + 18, y + step / 2 - 3, 10, { fill: state.data.places[id] ? COLORS.gold : null, stroke: COLORS.gold });
      ui.text(PLACES[id].name, x + 44, y + step / 2 + 6, { font: `27px ${FONT.sans}`, color: COLORS.white, maxWidth: w - 60 });
    });
    if (list.length > per) ui.text(`and ${list.length - per} more on the globe`, x, 262 + per * step + 30, { font: `22px ${FONT.sans}`, color: COLORS.muted });
    const p = PLACES[v.selected];
    if (!p) return;
    const y0 = v.all ? 820 : 700;
    ui.divider(x, y0 - 34, w);
    ui.text(p.name, x, y0 + 6, { font: `40px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    ui.text(p.region, x, y0 + 44, { font: `24px ${FONT.sans}`, color: COLORS.muted, maxWidth: w });
    const stories = placeStories(v.selected).slice(0, v.all ? 1 : 4);
    stories.forEach((st, i) => ui.text(`${st.kind}: ${st.title}`, x, y0 + 88 + i * 36, { font: `24px ${FONT.sans}`, color: COLORS.white, maxWidth: w }));
    const here = state.data.location === v.selected;
    if (!v.all) {
      ui.button('at-travel', x, H - 112, 330, 66, here ? 'You are here' : 'Travel here', () => { state.visitPlace(v.selected); sounds.success(); }, { active: here, size: 26 });
      ui.button('at-hub', x + 346, H - 112, 300, 66, 'Back to the Hub', () => { state.returnToHub(); sounds.back(); }, { disabled: state.data.location === null, size: 24 });
    } else {
      ui.button('at-travel', x, H - 112, 646, 66, here ? 'You are here' : `Travel to ${p.name}`, () => { state.visitPlace(v.selected); sounds.success(); }, { active: here, size: 26 });
    }
    if (atlas.hoverPin && atlas.hoverPin !== v.selected) {
      ui.text(PLACES[atlas.hoverPin].name, 520, H - 70, { font: `600 30px ${FONT.sans}`, color: COLORS.bright, align: 'center' });
    } else {
      ui.text('Drag the globe to turn it · choose a pin', 520, H - 70, { font: `24px ${FONT.sans}`, color: COLORS.muted, align: 'center' });
    }
  }

  // --- CODEX HIVE LABS: the lab's site, in the headset ---------------------------------------
  // The apps and Academy modules read live from codex-hive.com, as cards that
  // float in front of the stage: each tile's emblem floats above its card, and
  // the tile you point at comes toward you. What you choose is explained on the
  // panel (what opening it means on a Quest), with the ways to open it.
  const PER_PAGE = 8;
  const TILE = { w: 0.19, h: 0.225, ppm: 2000 };
  const GRID = { x: [-0.5, -0.285, -0.07, 0.145], y: [0.115, -0.145] };
  const codex = (() => {
    const holder = new THREE.Group();
    holder.visible = false;
    objects.add(holder);
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const emblemCache = new Map();
    const targets = [];
    let tiles = [];
    let hoverId = null;

    function monogram(item) {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        g.lineTo(128 + 104 * Math.cos(a), 128 + 104 * Math.sin(a));
      }
      g.closePath();
      g.fillStyle = 'rgba(30,32,38,0.85)';
      g.fill();
      g.lineWidth = 7;
      g.strokeStyle = COLORS.gold;
      g.stroke();
      g.fillStyle = COLORS.bright;
      g.font = `600 110px ${FONT.serif}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText((item.name.match(/[A-Za-z0-9]/) ?? ['H'])[0].toUpperCase(), 128, 136);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    function chipOn(g, text, x, y, color) {
      g.save();
      g.font = `600 20px ${FONT.sans}`;
      spaced(g, 2);
      const w = g.measureText(text).width + 28;
      roundRect(g, x, y, w, 34, 17);
      g.fillStyle = 'rgba(30,32,38,0.55)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = color;
      g.stroke();
      g.fillStyle = color;
      g.textBaseline = 'middle';
      g.fillText(text, x + 14, y + 18);
      g.restore();
      return w;
    }
    function drawTile(tile) {
      const { item, canvas } = tile;
      const selected = view.codex.selected === item.id, hover = hoverId === item.id;
      const g = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      g.clearRect(0, 0, w, h);
      g.save();
      roundRect(g, 12, 12, w - 24, h - 24, 30);
      const fill = g.createLinearGradient(0, 12, 0, h - 12);
      fill.addColorStop(0, 'rgba(112,108,102,0.97)');
      fill.addColorStop(0.2, 'rgba(84,85,90,0.97)');
      fill.addColorStop(1, 'rgba(60,63,71,0.97)');
      g.shadowColor = selected ? 'rgba(255,196,100,0.95)' : hover ? 'rgba(244,176,60,0.75)' : 'rgba(240,165,48,0.35)';
      g.shadowBlur = selected ? 24 : 12;
      g.fillStyle = fill;
      g.fill();
      g.shadowBlur = 0;
      g.lineWidth = selected ? 5 : 3;
      g.strokeStyle = selected ? '#FFDC8C' : hover ? '#F2CD84' : '#C9A86A';
      g.stroke();
      g.restore();
      const live = /^live$/i.test(item.status);
      let cx = 30;
      cx += chipOn(g, item.status.toUpperCase(), cx, 26, live ? COLORS.good : COLORS.gold) + 8;
      if (item.platform === 'windows') chipOn(g, 'WINDOWS', cx, 26, COLORS.muted);
      g.save();
      g.textAlign = 'center';
      g.fillStyle = '#F8E5BD';
      g.font = `600 38px ${FONT.serif}`;
      wrapText(g, item.name, w - 50, 2).forEach((line, i, all) => g.fillText(line, w / 2, 292 + i * 44 - (all.length === 1 ? -14 : 0)));
      g.fillStyle = COLORS.muted;
      g.font = `25px ${FONT.sans}`;
      wrapText(g, item.tagline || '', w - 50, 2).forEach((line, i) => g.fillText(line, w / 2, 386 + i * 31));
      g.restore();
      tile.texture.needsUpdate = true;
      tile.drawn = { selected, hover };
    }

    function dispose() {
      for (const tile of tiles) {
        holder.remove(tile.group);
        tile.card.geometry.dispose();
        tile.card.material.dispose();
        tile.texture.dispose();
        tile.emblem.geometry.dispose();
        if (!tile.emblemCached) tile.emblem.material.map?.dispose();
        tile.emblem.material.dispose();
      }
      tiles = [];
      targets.length = 0;
    }
    function loadEmblem(tile) {
      const url = tile.item.emblem;
      if (!url) return;
      const done = (tex) => {
        if (!tiles.includes(tile)) return;
        tile.emblem.material.map?.dispose();
        tile.emblem.material.map = tex;
        tile.emblem.material.needsUpdate = true;
        tile.emblemCached = true;
      };
      if (emblemCache.has(url)) { const cached = emblemCache.get(url); if (cached) done(cached); return; }
      loader.load(url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        emblemCache.set(url, tex);
        done(tex);
      }, undefined, () => emblemCache.set(url, null)); // keep the monogram
    }
    function build() {
      dispose();
      const v = view.codex;
      const items = site.items;
      const pages = Math.max(1, Math.ceil(items.length / PER_PAGE));
      v.page = Math.max(0, Math.min(pages - 1, v.page));
      items.slice(v.page * PER_PAGE, (v.page + 1) * PER_PAGE).forEach((item, i) => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(TILE.w * TILE.ppm);
        canvas.height = Math.round(TILE.h * TILE.ppm);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        const group = new THREE.Group();
        group.position.set(GRID.x[i % 4], GRID.y[Math.floor(i / 4)], 0.045);
        const card = new THREE.Mesh(new THREE.PlaneGeometry(TILE.w, TILE.h), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
        const emblem = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.118), new THREE.MeshBasicMaterial({ map: monogram(item), transparent: true, depthWrite: false, toneMapped: false }));
        emblem.position.set(0, 0.032, 0.026); // floats above its card
        card.renderOrder = LAYER.stageObject + 2;
        emblem.renderOrder = LAYER.stageObject + 3;
        group.add(card, emblem);
        holder.add(group);
        const tile = { item, group, card, emblem, canvas, texture, z: 0.045, scale: 1, drawn: null };
        card.userData.hit = {
          kind: 'module',
          onSelect: () => { v.selected = item.id; sounds.select(); repaint(); },
          onHover: () => { hoverId = item.id; },
          onLeave: () => { if (hoverId === item.id) hoverId = null; },
        };
        targets.push(card);
        tiles.push(tile);
        drawTile(tile);
        loadEmblem(tile);
      });
    }
    return {
      holder, targets, build,
      update(dt) {
        const e = 1 - Math.exp(-dt * 14);
        for (const tile of tiles) {
          const selected = view.codex.selected === tile.item.id, hover = hoverId === tile.item.id;
          if (!tile.drawn || tile.drawn.selected !== selected || tile.drawn.hover !== hover) drawTile(tile);
          const z = hover ? 0.09 : selected ? 0.07 : 0.045;
          const sc = hover ? 1.05 : selected ? 1.03 : 1;
          tile.z += (z - tile.z) * e;
          tile.scale += (sc - tile.scale) * e;
          tile.group.position.z = tile.z;
          tile.group.scale.setScalar(tile.scale);
          tile.emblem.position.z = 0.026 + (tile.z - 0.045) * 0.6; // the emblem rises further than the card
        }
      },
      state: () => tiles.map((t) => ({ id: t.item.id, z: +t.z.toFixed(3), scale: +t.scale.toFixed(3) })),
      get tileCount() { return tiles.length; },
    };
  })();
  site.on(() => { codex.build(); repaint(); });
  // Show the gateway, on one of its items if given.
  function showSite(id) {
    const v = view.codex;
    if (id) {
      const i = site.items.findIndex((item) => item.id === id);
      if (i >= 0) { v.selected = id; v.page = Math.floor(i / PER_PAGE); }
    }
    open('codex');
    sounds.select();
  }
  function when(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  }
  function drawCodex(ctx, ui) {
    const v = view.codex;
    const items = site.items;
    const pages = Math.max(1, Math.ceil(items.length / PER_PAGE));
    if (!site.find(v.selected)) v.selected = items[0]?.id;
    const item = site.find(v.selected);
    // Under the tiles: where this list came from, and a way to read the site again.
    const reading = site.loading;
    const sourceLine = site.source === 'live' ? `Live from codex-hive.com · read ${when(site.fetchedAt)}`
      : reading ? 'Reading codex-hive.com…'
      : site.source === 'saved' ? `Saved copy from ${when(site.fetchedAt)}${site.failed ? ' · could not reach the site' : ''}`
      : `Built-in list${site.failed ? ' · could not reach codex-hive.com' : ''}`;
    ui.button('cx-refresh', 112, 920, 230, 62, reading ? 'Reading…' : 'Refresh', () => { site.refresh(); sounds.select(); }, { disabled: reading, size: 24 });
    ui.text(sourceLine, 366, 960, { font: `22px ${FONT.sans}`, color: site.failed ? COLORS.bad : COLORS.muted, maxWidth: 560 });
    if (pages > 1) {
      ui.button('cx-prev', 1040, 920, 80, 62, '‹', () => { v.page = Math.max(0, v.page - 1); codex.build(); sounds.turn(); repaint(); }, { disabled: v.page === 0, size: 36 });
      ui.text(`${v.page + 1} / ${pages}`, 1161, 962, { font: `24px ${FONT.sans}`, color: COLORS.muted, align: 'center' });
      ui.button('cx-next', 1202, 920, 80, 62, '›', () => { v.page = Math.min(pages - 1, v.page + 1); codex.build(); sounds.turn(); repaint(); }, { disabled: v.page >= pages - 1, size: 36 });
    }
    if (!item) {
      ui.para('Nothing to show yet. The list will appear here once the site has been read.', 1262, 280, 468, { font: BODY, lineHeight: 40 });
      return;
    }
    // The chosen item.
    const x = 1306, w = 430;
    ctx.save();
    ctx.strokeStyle = 'rgba(232,201,143,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1280, 224);
    ctx.lineTo(1280, 990);
    ctx.stroke();
    ctx.restore();
    let y = ui.para(item.name, x, 268, w, { font: `600 42px ${FONT.serif}`, color: COLORS.bright, lineHeight: 48, maxLines: 2 });
    const cw = ui.chip(item.status.toUpperCase(), x, y - 22, { color: /^live$/i.test(item.status) ? COLORS.good : COLORS.gold, size: 20 });
    ui.chip(item.platform === 'windows' ? 'WINDOWS APP' : 'WEB APP', x + cw + 12, y - 22, { color: COLORS.muted, fill: 'rgba(191,182,164,0.10)', size: 20 });
    y = ui.para(item.blurb || item.tagline || '', x, y + 56, w, { font: `26px ${FONT.sans}`, lineHeight: 36, maxLines: 5 });
    ui.text(item.url.replace(/^https:\/\//, '').replace(/\/$/, ''), x, y + 12, { font: `22px ${FONT.sans}`, color: COLORS.muted, maxWidth: w });
    siteActions(ui, item, x, 668, w, 'cx', { noteLines: 4 });
    siteButtons(ui, item, x, 826, w, 'cx');
  }

  // --- ASTRA ------------------------------------------------------------------------------
  // The Moon's phase from the mean synodic month, counted from the new moon
  // of 6 January 2000, 18:14 UTC. Good to about half a day.
  const SYNODIC = 29.530588853;
  const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
  function moon(now = Date.now()) {
    const age = (((now - NEW_MOON) / 86_400_000) % SYNODIC + SYNODIC) % SYNODIC;
    const lit = (1 - Math.cos((2 * Math.PI * age) / SYNODIC)) / 2;
    const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
    const name = names[Math.floor(((age / SYNODIC) * 8) + 0.5) % 8];
    const toFull = ((SYNODIC / 2 - age) % SYNODIC + SYNODIC) % SYNODIC;
    return { age, lit, name, nextFull: new Date(now + toFull * 86_400_000) };
  }
  function drawMoon(ctx, cx, cy, r, age) {
    const p = age / SYNODIC;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1a2430';
    ctx.fill();
    // Lit half, then the terminator ellipse added (gibbous) or cut (crescent).
    const waxing = p < 0.5;
    const k = Math.cos(2 * Math.PI * p); // 1 new, -1 full
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, !waxing);
    ctx.ellipse(cx, cy, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0 ? waxing : !waxing);
    ctx.fillStyle = '#f3e6c4';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.gold;
    ctx.stroke();
    ctx.restore();
  }
  function drawAstra(ctx, ui) {
    appCard(ui, APPS.astra, 64, 200, 900, 'astra-open');
    ui.para(site.find('astra')?.blurb || 'Hive Astra follows the solar system as it moves: the planets, signals and missions.', 64, 600, 880, { font: BODY, lineHeight: 40, maxLines: 4 });
    ui.button('astra-lessons', 64, H - 136, 420, 72, 'Astronomy lessons', () => { focus('astronomy'); open('archives'); });
    const m = moon();
    const x = 1040;
    label(ui, 'Tonight’s Moon', x, 230);
    drawMoon(ctx, x + 150, 420, 130, m.age);
    ui.text(m.name, x + 330, 380, { font: `40px ${FONT.serif}`, color: COLORS.bright, maxWidth: W - x - 380 });
    ui.text(`${Math.round(m.lit * 100)}% lit · ${m.age.toFixed(1)} days old`, x + 330, 430, { font: BODY, color: COLORS.white });
    ui.text(`Next full moon: ${m.nextFull.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`, x + 330, 476, { font: `26px ${FONT.sans}`, color: COLORS.muted });
    ui.para('Worked out on this device from the average length of the Moon’s cycle, so it can be up to half a day out.', x, 640, W - x - 80, { font: `24px ${FONT.sans}`, color: COLORS.muted, lineHeight: 34 });
  }

  // --- HIVE SENSE -------------------------------------------------------------------------
  function drawSense(ctx, ui) {
    const st = sense.status();
    label(ui, 'Status', 64, 230);
    const rows = [
      ['View', st.mode === 'immersive-ar' ? 'Passthrough' : st.mode === 'immersive-vr' ? 'VR' : 'Preview on this screen'],
      ['Depth sensing', st.depth ? 'On' : st.mode === 'immersive-ar' ? 'Not available' : 'Passthrough only'],
      ['Room surfaces', st.mode === 'immersive-ar' ? `${st.planes} planes · ${st.meshes} meshes` : 'Passthrough only'],
      ['Honeycomb on', st.source],
    ];
    rows.forEach(([k, val], i) => {
      ui.text(k, 64, 290 + i * 60, { font: BODY, color: COLORS.muted });
      ui.text(val, 380, 290 + i * 60, { font: BODY, color: COLORS.white, maxWidth: 600 });
    });
    ui.button('sense-toggle', 64, 560, 520, 90, st.on ? 'Hive Sense is on' : 'Turn on Hive Sense', () => { sense.set(!sense.status().on); sounds.select(); repaint(); }, { active: st.on, size: 32 });
    ui.para('In passthrough, Hive Sense lays the honeycomb on your real walls, floor and furniture, from the room mesh after Space Setup or straight from the depth sensor. In VR it becomes a dome around you.', 64, 720, 900, { font: BODY, lineHeight: 40, maxLines: 5 });
    const ctxX = 1100;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const x = ctxX + c * 112 + (r % 2) * 56, y = 300 + r * 97;
        hex(ctx, x, y, 56, { stroke: st.on ? COLORS.bright : COLORS.line, width: st.on ? 3 : 2, fill: st.on && (r + c) % 3 === 0 ? 'rgba(249,220,156,0.12)' : null });
      }
    }
  }

  // --- ROSETTA LOGOS ---------------------------------------------------------------------
  function drawRosetta(ctx, ui) {
    const v = view.rosetta;
    WORDS.forEach((w, i) => {
      const y = 190 + i * 76;
      ui.row(`ro-${w.id}`, 56, y, 420, 68, () => { v.word = w.id; state.studyWord(w.id); sounds.select(); repaint(); }, { selected: v.word === w.id });
      hex(ctx, 86, y + 34, 10, { fill: state.data.words[w.id] ? COLORS.gold : null, stroke: COLORS.gold });
      ui.text(w.en, 112, y + 44, { font: `29px ${FONT.sans}`, color: COLORS.white, maxWidth: 350 });
    });
    const w = WORDS.find((x) => x.id === v.word);
    if (!state.data.words[w.id]) later(() => state.studyWord(w.id));
    const x = 540, cw = W - 604;
    ui.text(w.en, x, 254, { font: `60px ${FONT.serif}`, color: COLORS.bright });
    const langs = [
      ['Hebrew', w.he, w.heT, FONT.hebrew, 'rtl'],
      ['Greek', w.el, w.elT, FONT.serif, 'ltr'],
      ['Latin', w.la, '', FONT.serif, 'ltr'],
    ];
    langs.forEach(([name, word, translit, font, dir], i) => {
      const y = 360 + i * 120;
      label(ui, name, x, y - 22);
      ctx.save();
      ctx.direction = dir;
      ctx.font = `56px ${font}`;
      ctx.fillStyle = COLORS.white;
      ctx.textAlign = dir === 'rtl' ? 'right' : 'left';
      ctx.fillText(word, dir === 'rtl' ? x + 320 : x, y + 44);
      ctx.restore();
      if (translit) ui.text(translit, x + 380, y + 40, { font: `italic 32px ${FONT.serif}`, color: COLORS.muted });
    });
    ui.para(w.note, x, 760, cw, { font: `26px ${FONT.sans}`, color: COLORS.white, lineHeight: 36, maxLines: 3 });
    ui.button('ro-open', x, H - 130, 460, 72, 'Open Rosetta Logos', () => openAppHere(site.find('rosetta') ?? APPS.rosetta), { active: true, size: 26 });
    ui.button('ro-scribe', x + 480, H - 130, 340, 72, 'Hive Scribe', () => openAppHere(site.find('scribe') ?? APPS.scribe), { size: 26 });
    ui.button('ro-babble', x + 840, H - 130, 340, 72, 'Hive-Babble (Windows)', () => showSite('babble'), { size: 22 });
    ui.text('Rosetta Logos is preliminary.', x, H - 150, { font: `22px ${FONT.sans}`, color: COLORS.muted });
  }

  // --- HIVE FORGE (a hex board in front of the stage) ---------------------------------
  const forge = (() => {
    const RING = 3;
    const cell = 0.045; // metres, centre to corner
    const holder = new THREE.Group();
    // Tilted back like a tabletop, and far enough forward that its top edge
    // stays in front of the stage panel.
    holder.position.set(-0.27, -0.05, 0.2);
    holder.rotation.x = -THREE.MathUtils.degToRad(28);
    const all = [];
    for (let q = -RING; q <= RING; q++) {
      for (let r = Math.max(-RING, -q - RING); r <= Math.min(RING, -q + RING); r++) all.push([q, r]);
    }
    const toXY = (q, r) => [cell * Math.sqrt(3) * (q + r / 2), -cell * 1.5 * r];
    // A 6-sided cylinder turned to face you is a pointy-topped hexagon,
    // which is what this (pointy-top, axial) grid needs.
    const tileGeo = new THREE.CylinderGeometry(cell * 0.96, cell * 0.96, 0.006, 6).rotateX(Math.PI / 2);
    const tiles = new THREE.InstancedMesh(tileGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color('#13222f'), metalness: 0.1, roughness: 0.85 }), all.length);
    const m = new THREE.Matrix4();
    all.forEach(([q, r], i) => { const [x, y] = toXY(q, r); tiles.setMatrixAt(i, m.makeTranslation(x, y, 0)); });
    holder.add(tiles);
    const edges = [];
    for (const [q, r] of all) {
      const [x, y] = toXY(q, r);
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + (k * Math.PI) / 3, b = a + Math.PI / 3;
        edges.push(x + cell * Math.cos(a), y + cell * Math.sin(a), 0.004, x + cell * Math.cos(b), y + cell * Math.sin(b), 0.004);
      }
    }
    holder.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(edges, 3)),
      new THREE.LineBasicMaterial({ color: new THREE.Color(COLORS.line), toneMapped: false }),
    ));
    const cellGeo = new THREE.CylinderGeometry(cell * 0.9, cell * 0.9, 0.05, 6).rotateX(Math.PI / 2).translate(0, 0, 0.028);
    const gold = new THREE.MeshStandardMaterial({ color: new THREE.Color(COLORS.gold), metalness: 0.55, roughness: 0.35, emissive: new THREE.Color('#3a2a10') });
    const cells = new THREE.InstancedMesh(cellGeo, gold, all.length);
    cells.count = 0;
    holder.add(cells);
    const ghost = new THREE.Mesh(cellGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.bright), transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }));
    ghost.visible = false;
    holder.add(ghost);
    const board = new THREE.Mesh(new THREE.CircleGeometry(cell * Math.sqrt(3) * (RING + 0.6), 6), new THREE.MeshBasicMaterial({ visible: false }));
    board.position.z = 0.002;
    holder.add(board);
    const axial = (point) => {
      const p = holder.worldToLocal(point.clone());
      const q = ((Math.sqrt(3) / 3) * p.x + (1 / 3) * p.y) / cell;
      const r = (-(2 / 3) * p.y) / cell;
      // Cube rounding.
      let x = q, z = r, y = -x - z;
      let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
      const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
      if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry;
      if (Math.max(Math.abs(rx), Math.abs(rz), Math.abs(-rx - rz)) > RING) return null;
      return [rx, rz];
    };
    board.userData.hit = {
      kind: 'module',
      onHover: (info) => {
        const a = axial(info.point);
        ghost.visible = Boolean(a);
        if (a) { const [x, y] = toXY(...a); ghost.position.set(x, y, 0.001); }
      },
      onLeave: () => { ghost.visible = false; },
      onSelect: (info) => {
        const a = axial(info.point);
        if (!a) return;
        const key = `${a[0]},${a[1]}`;
        const cur = [...state.data.forge];
        const had = cur.includes(key);
        view.forge.history.push(cur);
        const next = had ? cur.filter((c) => c !== key) : [...cur, key];
        const combBefore = hasComb(cur);
        state.setForge(next);
        if (!had && hasComb(next) && !combBefore) sounds.success(); else sounds.select();
      },
    };
    function refresh() {
      const placed = state.data.forge.map((k) => k.split(',').map(Number));
      cells.count = placed.length;
      placed.forEach(([q, r], i) => { const [x, y] = toXY(q, r); cells.setMatrixAt(i, m.makeTranslation(x, y, 0)); });
      cells.instanceMatrix.needsUpdate = true;
    }
    holder.visible = false;
    objects.add(holder);
    return { holder, refresh, targets: [board] };
  })();
  function drawForge(ctx, ui) {
    const v = view.forge;
    const n = state.data.forge.length;
    const comb = hasComb(state.data.forge);
    const x = 1030, w = W - 1094;
    label(ui, 'Your comb', x, 230);
    ui.text(`${n} ${n === 1 ? 'cell' : 'cells'}`, x, 296, { font: `56px ${FONT.serif}`, color: COLORS.bright });
    ui.check(x + 18, 360, 15, comb);
    ui.text(comb ? 'A seven-cell comb is closed' : 'Close a seven-cell comb', x + 48, 370, { font: `26px ${FONT.sans}`, color: comb ? COLORS.good : COLORS.white, maxWidth: w - 48 });
    ui.para('A comb closes when one cell has all six neighbours. Point at the board and choose a hexagon to forge a cell; choose it again to melt it down. Bees build this way because hexagons share every wall.', x, 450, w, { font: `26px ${FONT.sans}`, color: COLORS.muted, lineHeight: 36, maxLines: 6 });
    ui.button('fo-undo', x, H - 220, 310, 70, 'Undo', () => { const prev = v.history.pop(); if (prev) { state.setForge(prev); sounds.back(); } }, { disabled: !v.history.length, size: 26 });
    ui.button('fo-clear', x + 330, H - 220, 310, 70, 'Clear', () => { v.history.push([...state.data.forge]); state.setForge([]); sounds.back(); }, { disabled: !n, size: 26 });
  }

  // --- ERO -------------------------------------------------------------------------------------
  function drawEro(ctx, ui) {
    appCard(ui, APPS.ero, 64, 200, 900, 'ero-open');
    label(ui, 'Space weather', 64, 590);
    ui.para('Space weather is the changing state of space around the Earth, driven by the Sun: the solar wind, solar flares and coronal mass ejections. When they reach the Earth they can stir geomagnetic storms, which brighten the auroras and can disturb satellites, radio and power grids.', 64, 636, 900, { font: `26px ${FONT.sans}`, lineHeight: 36, maxLines: 7 });
    const cx = 1370, cy = 540;
    ctx.save();
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 120 + i * 46, 70 + i * 30, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(201,163,106,${0.55 - i * 0.08})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 70, 0, Math.PI * 2);
    ctx.fillStyle = '#163049';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.bright;
    ctx.stroke();
    ctx.restore();
    ui.text('The Earth and its magnetic field', cx, cy + 290, { font: `22px ${FONT.sans}`, color: COLORS.muted, align: 'center' });
  }

  // --- HIVE CHRONOS ------------------------------------------------------------------------
  // A piecewise scale: the deep past compressed, recent centuries opened out.
  const SPAN = [[-3500, 0], [-500, 0.3], [500, 0.5], [1500, 0.68], [2030, 1]];
  function yearX(year, x0, x1) {
    for (let i = 1; i < SPAN.length; i++) {
      const [ya, fa] = SPAN[i - 1], [yb, fb] = SPAN[i];
      if (year <= yb) return x0 + (fa + ((year - ya) / (yb - ya)) * (fb - fa)) * (x1 - x0);
    }
    return x1;
  }
  function drawChronos(ctx, ui) {
    const v = view.chronos;
    const events = v.focusOnly ? TIMELINE.filter((t) => t.subject === state.data.focus) : TIMELINE;
    if (!events.some((e) => e.id === v.selected)) v.selected = events[0]?.id ?? null;
    const x0 = 120, x1 = W - 120, axisY = 430;
    ui.button('ch-all', 64, 186, 300, 60, 'All subjects', () => { v.focusOnly = false; repaint(); }, { active: !v.focusOnly, size: 24 });
    ui.button('ch-focus', 380, 186, 380, 60, subjectById(state.data.focus).name, () => { v.focusOnly = true; repaint(); }, { active: v.focusOnly, size: 24 });
    ctx.save();
    ctx.fillStyle = COLORS.line;
    ctx.fillRect(x0, axisY - 2, x1 - x0, 4);
    for (const [year, lab] of [[-3000, '3000 BC'], [-2000, '2000 BC'], [-1000, '1000 BC'], [1, 'AD 1'], [1000, '1000'], [1500, '1500'], [1800, '1800'], [2000, '2000']]) {
      const x = yearX(year, x0, x1);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(x - 1, axisY - 14, 2, 28);
      ctx.font = `20px ${FONT.sans}`;
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = 'center';
      ctx.fillText(lab, x, axisY + 46);
    }
    ctx.restore();
    events.forEach((e, i) => {
      const x = yearX(e.year, x0, x1);
      const up = i % 2 === 0;
      const y = up ? axisY - 70 - (i % 4 === 0 ? 0 : 44) : axisY + 90 + (i % 4 === 1 ? 0 : 44);
      const sel = e.id === v.selected;
      ctx.save();
      ctx.strokeStyle = sel ? COLORS.bright : 'rgba(201,163,106,0.5)';
      ctx.lineWidth = sel ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x, axisY);
      ctx.lineTo(x, y + (up ? 16 : -16));
      ctx.stroke();
      ctx.restore();
      hex(ctx, x, y, sel ? 18 : 13, { fill: state.data.moments[e.id] ? COLORS.gold : COLORS.navy, stroke: sel ? COLORS.bright : COLORS.gold, width: sel ? 4 : 2 });
      ui.region(`ch-${e.id}`, x - 26, y - 26, 52, 52, () => { v.selected = e.id; state.openMoment(e.id); sounds.select(); repaint(); });
      if (ui.isHover(`ch-${e.id}`) && !sel) ui.text(e.title, x, up ? y - 30 : y + 50, { font: `600 22px ${FONT.sans}`, color: COLORS.bright, align: 'center' });
    });
    const e = TIMELINE.find((t) => t.id === v.selected);
    if (!e) return;
    if (!state.data.moments[e.id]) later(() => state.openMoment(e.id));
    const y0 = 660;
    ui.divider(64, y0 - 40, W - 128);
    ui.text(e.label, 64, y0 + 10, { font: `600 28px ${FONT.sans}`, color: COLORS.muted, spacing: 2 });
    ui.text(e.title, 64, y0 + 66, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: 1100 });
    ui.para(e.text, 64, y0 + 120, 1100, { font: BODY, lineHeight: 40, maxLines: 2 });
    placeLine(ui, e.place, 64, y0 + 226, 900);
    ui.chip(subjectById(e.subject).name.toUpperCase(), 64 + 1120 - 260, y0 - 4, { size: 20 });
    const idx = events.findIndex((t) => t.id === e.id);
    const go = (d) => { const n = events[idx + d]; if (n) { v.selected = n.id; sounds.turn(); repaint(); } };
    ui.button('ch-prev', W - 560, y0 + 40, 230, 68, '◀ Earlier', () => go(-1), { disabled: idx <= 0, size: 24 });
    ui.button('ch-next', W - 310, y0 + 40, 230, 68, 'Later ▶', () => go(1), { disabled: idx >= events.length - 1, size: 24 });
    ui.button('ch-atlas', W - 560, y0 + 140, 480, 68, 'Show on the Atlas', () => {
      state.followMoment(e.id);
      sounds.success();
      showPlace(e.place);
    }, { active: true, size: 24 });
  }

  // --- notices, inbox and the subject card --------------------------------------------
  function drawNotices(ctx, ui) {
    const list = state.notices();
    if (!list.length) {
      ui.text('All quiet. Notices about quests, levels and new paths gather here.', 64, 260, { font: BODY, color: COLORS.muted });
      return;
    }
    list.slice(0, 10).forEach((n, i) => {
      const y = 196 + i * 80;
      const color = n.kind === 'level' ? COLORS.bright : n.kind === 'quest' ? COLORS.good : COLORS.gold;
      hex(ctx, 92, y + 34, 15, { fill: n.read ? null : color, stroke: color, width: 3 });
      ui.text(n.text, 128, y + 44, { font: `30px ${FONT.sans}`, color: n.read ? COLORS.muted : COLORS.white, maxWidth: W - 420 });
      ui.text(timeAgo(n.at), W - 90, y + 44, { font: `24px ${FONT.sans}`, color: COLORS.muted, align: 'right' });
    });
  }
  function drawInbox(ctx, ui) {
    const v = view.inbox;
    const msgs = state.messages();
    if (!msgs.some((m) => m.id === v.selected)) v.selected = msgs[0].id;
    msgs.forEach((m, i) => {
      const y = 196 + i * 110;
      ui.row(`in-${m.id}`, 56, y, 620, 100, () => { v.selected = m.id; state.markMessageRead(m.id); sounds.select(); repaint(); }, { selected: v.selected === m.id });
      if (!m.read) { ctx.save(); ctx.beginPath(); ctx.arc(86, y + 50, 9, 0, Math.PI * 2); ctx.fillStyle = COLORS.bright; ctx.fill(); ctx.restore(); }
      ui.text(m.title, 112, y + 44, { font: `${m.read ? 400 : 600} 29px ${FONT.sans}`, color: COLORS.white, maxWidth: 540 });
      ui.text(m.from, 112, y + 80, { font: `22px ${FONT.sans}`, color: COLORS.muted, maxWidth: 540 });
    });
    const m = msgs.find((x) => x.id === v.selected);
    if (!m.read) later(() => state.markMessageRead(m.id));
    ui.text(m.title, 740, 250, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: W - 820 });
    ui.text(`From ${m.from}`, 740, 296, { font: `24px ${FONT.sans}`, color: COLORS.muted });
    ui.para(m.body, 740, 370, W - 820, { font: `30px ${FONT.sans}`, lineHeight: 44, maxLines: 12 });
  }
  function drawSubject(ctx, ui) {
    const s = subjectById(state.data.focus);
    const chosen = state.data.paths.includes(s.id);
    ui.text(s.name, 64, 260, { font: `64px ${FONT.serif}`, color: COLORS.bright });
    ui.para(s.blurb, 64, 330, 980, { font: `32px ${FONT.sans}`, lineHeight: 46, maxLines: 3 });
    placeLine(ui, s.home, 64, 480, 900);
    label(ui, 'Lessons', 64, 560);
    lessonsFor(s.id).forEach((l, i) => {
      const read = state.data.lessons[l.id]?.read;
      hex(ctx, 84, 600 + i * 56 - 10, 10, { fill: read ? COLORS.gold : null, stroke: COLORS.gold });
      ui.text(l.title, 110, 600 + i * 56, { font: BODY, color: COLORS.white });
    });
    const q = state.questView(`path-${s.id}`);
    const x = 1140, w = W - 1204;
    label(ui, `Path of ${s.name}`, x, 230);
    if (q.status === 'locked') ui.para('Choose this subject as a path to begin its quest: three lessons, a knowledge check and a place on the Atlas.', x, 280, w, { font: `26px ${FONT.sans}`, color: COLORS.muted, lineHeight: 36, maxLines: 5 });
    else objectivesList(ui, q, x, 300, w, { size: 25, gap: 52 });
    ui.button('su-choose', x, 560, w, 80, chosen ? 'On your path' : 'Choose this path', () => {
      if (state.choosePath(s.id)) sounds.success();
      repaint();
    }, { active: true, size: 30 });
    ui.button('su-lessons', x, 660, w, 70, 'Open its lessons', () => open('archives'), { size: 26 });
    ui.button('su-atlas', x, 746, w, 70, 'See it on the Atlas', () => showPlace(s.home), { size: 26 });
    if (SUBJECT_PAGES[s.id]) ui.button('su-site', x, 832, w, 70, `${s.name} on the site, in VR`, () => openSite(SUBJECT_PAGES[s.id], s.name), { size: 24 });
  }

  // --- the module table ---------------------------------------------------------------
  const MODULES = {
    hub: { draw: drawHub },
    quests: { draw: drawQuests, scroll: (d) => { view.quests.scroll += d; } },
    archives: { draw: drawArchives },
    atlas: {
      draw: drawAtlas, object: atlas.holder, targets: atlas.targets,
      onOpen: () => {
        // Keep the selection within the list on show: the focus subject's
        // places, or all of them.
        const v = view.atlas;
        const list = v.all ? Object.keys(PLACES) : placesFor(state.data.focus);
        if (!list.includes(v.selected)) v.selected = list.includes(state.data.location) ? state.data.location : list[0];
        atlas.spinTo(v.selected);
      },
    },
    codex: {
      draw: drawCodex,
      title: 'Codex Hive Labs',
      subtitle: 'codex-hive.com: apps, research and games from the Hive',
      object: codex.holder,
      targets: codex.targets,
      onOpen: () => { codex.build(); site.ensure(); },
    },
    astra: { draw: drawAstra },
    sense: { draw: drawSense },
    rosetta: {
      draw: drawRosetta,
      scroll: (d) => { const i = WORDS.findIndex((w) => w.id === view.rosetta.word); const n = WORDS[Math.max(0, Math.min(WORDS.length - 1, i + d))]; view.rosetta.word = n.id; },
    },
    forge: { draw: drawForge, object: forge.holder, targets: forge.targets, onOpen: () => forge.refresh() },
    ero: { draw: drawEro },
    chronos: {
      draw: drawChronos,
      step: (d) => {
        const v = view.chronos;
        const events = v.focusOnly ? TIMELINE.filter((t) => t.subject === state.data.focus) : TIMELINE;
        const i = events.findIndex((t) => t.id === v.selected);
        const n = events[Math.max(0, Math.min(events.length - 1, i + d))];
        if (n) v.selected = n.id;
      },
    },
    notices: { draw: drawNotices, title: 'Notices', subtitle: 'Quests, levels and new paths', onOpen: () => setTimeout(() => state.markNoticesRead(), 1500) },
    inbox: { draw: drawInbox, title: 'Messages', subtitle: 'From the Academy' },
    subject: { draw: drawSubject, title: 'Subject', subtitle: 'The subject lit on the bar' },
    // A scene (scenes/): you are standing in a lesson's model. × hides this panel and leaves you in the scene (B or Y brings it back);
    // 'Leave the scene' puts the place you were in back.
    scene: {
      draw: (ctx, ui) => {
        const status = scenes.status();
        drawScenePanel(ctx, ui, {
          W, H, status, scenes, sounds,
          leave: () => { if (scenes.active) scenes.stop(); else { scenes.cancel(); scenes.clearProblem(); close(); } sounds.back(); },
          readPage: status.page && status.state === 'on' ? () => openSite(status.page, status.name) : null,
        });
      },
      title: () => scenes.status().name || 'A scene',
      subtitle: () => (scenes.status().mode === 'desk' ? 'Press wedges into clay, by the light of a lamp' : 'You are standing in the model, at full size'),
      onClose: () => { close(); sounds.back(); },
    },
    // A page of the lab's sites, opened in the session (pages/). Its title is the page's own; × goes back a page, and past the first
    // page returns to the module the visitor came from.
    page: {
      draw: (ctx) => pages.draw(ctx),
      title: () => pages.title(),
      subtitle: () => pages.subtitle(),
      scroll: (d) => pages.scroll(d),
      step: (d) => pages.step(d),
      onClose: () => pages.back(),
    },
  };

  // The page layer. It opens pages on the stage as the 'page' module and goes back to where the visitor came from when it is done.
  const pages = createPages({
    stage,
    sounds,
    repaint: () => repaint(),
    show: () => { if (current !== 'page') open('page'); else repaint(); },
    leave: (to) => { if (to && to !== 'page' && MODULES[to]) open(to); else { close(); } },
    handoff,
    // A lesson page with a place of its own in here: the reader offers it, in this session, beside the Quest Browser. A model to walk
    // through, or a desk to sit at.
    walkFor: (url) => {
      const lesson = scenes && LESSONS.find((l) => (l.walk || l.desk) && url.pathname === l.page);
      if (!lesson) return null;
      const here = scenes.active && scenes.id === (lesson.walk ?? lesson.desk);
      if (lesson.walk) return { label: here ? 'Back in the scene' : 'Walk there', run: () => walkTo(lesson) };
      return { label: here ? 'Back at the desk' : 'Press a tablet', run: () => deskTo(lesson) };
    },
  });

  function titleFor(id) {
    const nav = NAV.find((n) => n.id === id);
    const mod = MODULES[id];
    const pick = (v) => (typeof v === 'function' ? v() : v);
    return { title: pick(mod.title) ?? nav?.title ?? id, subtitle: pick(mod.subtitle) ?? nav?.subtitle ?? '' };
  }

  function paint(ctx, ui, frame) {
    if (!current) return;
    const { title, subtitle } = titleFor(current);
    frame(title, subtitle, MODULES[current].onClose ?? (() => { close(); sounds.back(); }));
    MODULES[current].draw(ctx, ui);
    // While a scene is on, every other module has a way back to it.
    if (scenes?.active && current !== 'scene') ui.button('scene-back', W - 128 - 24 - 250, 52, 250, 56, 'Back to scene', () => { open('scene'); sounds.select(); }, { size: 22, active: true });
  }

  function repaint() {
    if (current) stage.paint(paint);
  }

  function open(id) {
    if (!MODULES[id]) return;
    if (current === 'page' && id !== 'page') pages.reset(); // another module takes the stage: the pages that were open are done with
    const navIndex = NAV.findIndex((n) => n.id === id);
    if (navIndex >= 0) {
      hud.setNav(navIndex);
      state.visit(id);
    }
    if (current && current !== id) MODULES[current].object && (MODULES[current].object.visible = false);
    current = id;
    stage.mesh.visible = true;
    const mod = MODULES[id];
    if (mod.object) mod.object.visible = true;
    mod.onOpen?.();
    repaint();
  }

  function close() {
    if (!current) return;
    if (current === 'page') pages.reset();
    const mod = MODULES[current];
    if (mod.object) mod.object.visible = false;
    current = null;
    stage.mesh.visible = false;
    stage.clear();
  }

  // Redraw when progress changes (the module on stage may show it).
  state.on((type) => {
    if (type === 'change') {
      if (current === 'forge') forge.refresh();
      repaint();
    }
  });

  // Module objects draw in the HUD's late pass, just after the stage.
  objects.traverse((o) => {
    if (!o.isMesh && !o.isLineSegments && !o.isInstancedMesh) return;
    o.renderOrder = LAYER.stageObject;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m && m.visible !== false) m.transparent = true;
  });

  return {
    open,
    close,
    // Escape, or B and Y on a controller: back a page when pages are open, else close what is on stage.
    dismiss() {
      if (current === 'page') pages.back();
      else if (current === 'scene' && scenes.selection) { scenes.clearSelection(); sounds.back(); }
      else { close(); sounds.back(); }
    },
    repaint,
    get current() { return current; },
    // 3D things the pointer can hit, while their module is open.
    targets() {
      const mod = current && MODULES[current];
      return mod?.targets ?? [];
    },
    // Thumbstick or arrow keys while pointing at the stage.
    stick(dx, dy) {
      const mod = current && MODULES[current];
      if (!mod) return false;
      if (dy && mod.scroll) { mod.scroll(dy); repaint(); return true; }
      if (dx && mod.step) { mod.step(dx); repaint(); return true; }
      if (dx && current === 'archives') {
        const i = SUBJECTS.findIndex((s) => s.id === state.data.focus);
        focus(SUBJECTS[(i + dx + SUBJECTS.length) % SUBJECTS.length].id);
        return true;
      }
      return false;
    },
    update(dt) {
      if (current === 'atlas') atlas.update(dt);
      if (current === 'codex') codex.update(dt);
      if (current === 'page') pages.update(dt);
    },
    view,
    showSite,
    codex,
    pages,
    openItem,
  };
}
