// Hive Academy progress: XP and levels, quests, notices, the inbox and
// settings, kept in this browser's storage.
//
// Quest objectives are worked out from what you have done (lessons read,
// places visited, cells forged…), not counted as events happen. So work done
// before a quest unlocks still counts, and nothing can drift out of step.
// Rewards are paid once, the first time a quest is seen complete.

import {
  QUESTS, LESSONS, TIMELINE, SUBJECTS, NAV, LEVELS, RANKS, XP, MESSAGES, PLACES, WORDS,
  LIGHTS, questById, lessonsFor, subjectById, worldById, lightById,
} from './content.js';

const KEY = 'hiveacademy.v1';
const SIZES = ['compact', 'standard', 'large'];

function fresh() {
  return {
    v: 1,
    xp: 0,
    briefed: false,
    focus: 'mathematics', // the subject lit on the bar
    paths: [], // subjects chosen as paths, oldest first
    tracked: 'foundations', // the quest shown on the HUD
    nav: 'hub',
    visited: {},
    lessons: {}, // id -> { read, passed, answered }
    moments: {},
    followed: false,
    places: {},
    words: {},
    location: null, // a PLACES id, or null for the Discovery Hub
    forge: [], // "q,r" cells
    sense: { on: false, room: false },
    rewarded: {},
    announced: {},
    notices: [],
    read: {},
    noticeSeq: 0,
    settings: { size: 'standard', follow: true, sound: true, world: 'hub', light: LIGHTS[0].id },
  };
}

// Keep what parses and has the right shape; anything else starts fresh.
function revive(raw) {
  const base = fresh();
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return base;
  const out = { ...base };
  for (const key of Object.keys(base)) {
    const want = base[key];
    const got = raw[key];
    if (got === undefined || got === null && want !== null) continue;
    if (Array.isArray(want) ? Array.isArray(got) : typeof got === typeof want || want === null) out[key] = got;
  }
  out.settings = { ...base.settings, ...(typeof raw.settings === 'object' && raw.settings ? raw.settings : {}) };
  if (!SIZES.includes(out.settings.size)) out.settings.size = 'standard';
  if (!worldById(out.settings.world)) out.settings.world = 'hub';
  if (!lightById(out.settings.light)) out.settings.light = LIGHTS[0].id;
  out.sense = { ...base.sense, ...(typeof raw.sense === 'object' && raw.sense ? raw.sense : {}) };
  if (!subjectById(out.focus)) out.focus = base.focus;
  out.paths = out.paths.filter((p) => subjectById(p));
  if (!questById(out.tracked)) out.tracked = base.tracked;
  if (out.location !== null && !PLACES[out.location]) out.location = null;
  out.forge = out.forge.filter((c) => typeof c === 'string' && /^-?\d+,-?\d+$/.test(c)).slice(0, 400);
  out.notices = out.notices.filter((n) => n && typeof n.text === 'string').slice(-40);
  out.xp = Number.isFinite(out.xp) && out.xp >= 0 ? Math.floor(out.xp) : 0;
  return out;
}

const NEIGHBOURS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
// A seven-cell comb: some cell with all six neighbours forged.
export function hasComb(cells) {
  const set = new Set(cells);
  return cells.some((c) => {
    const [q, r] = c.split(',').map(Number);
    return NEIGHBOURS.every(([dq, dr]) => set.has(`${q + dq},${r + dr}`));
  });
}

// Places that belong to a subject: where its lessons and moments happen.
export function placesFor(subjectId) {
  const ids = new Set();
  for (const l of lessonsFor(subjectId)) if (l.place) ids.add(l.place);
  for (const t of TIMELINE) if (t.subject === subjectId) ids.add(t.place);
  return [...ids];
}

export function levelFor(xp) {
  let level = 1;
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i]) level = i + 1;
  const from = LEVELS[level - 1];
  const to = LEVELS[level] ?? null;
  return {
    level,
    rank: RANKS[level - 1] ?? RANKS.at(-1),
    xp,
    from,
    to,
    fraction: to === null ? 1 : (xp - from) / (to - from),
  };
}

export function createAcademyState({ storage = globalThis.localStorage, now = () => Date.now() } = {}) {
  let s = load();
  const listeners = new Set();
  let saveTimer = 0;

  function load() {
    try { return revive(JSON.parse(storage?.getItem(KEY) ?? 'null')); } catch { return fresh(); }
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { storage?.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: progress lasts this visit */ }
    }, 250);
  }
  function emit(type, detail) {
    for (const fn of listeners) {
      try { fn(type, detail); } catch (err) { console.error(err); }
    }
  }
  function changed(type, detail) {
    evaluate();
    save();
    emit(type, detail);
    emit('change', { type });
  }

  function notice(text, kind = 'info') {
    s.noticeSeq += 1;
    s.notices.push({ id: s.noticeSeq, text, kind, at: now(), read: false });
    if (s.notices.length > 40) s.notices.splice(0, s.notices.length - 40);
    emit('notice', { text, kind });
  }

  function addXp(amount, why) {
    if (!amount) return;
    const before = levelFor(s.xp).level;
    s.xp += amount;
    emit('xp', { amount, why });
    const after = levelFor(s.xp);
    if (after.level > before) {
      notice(`Level ${after.level} · ${after.rank}`, 'level');
      emit('level', after);
    }
  }

  // --- quests --------------------------------------------------------------

  function objectiveValue(quest, obj) {
    const kind = quest.id.startsWith('path-') ? 'path' : quest.id;
    switch (`${kind}.${obj.id}`) {
      case 'foundations.briefing': return s.briefed;
      case 'foundations.explore': return Object.keys(s.visited).filter((k) => k !== 'hub').length;
      case 'foundations.path': return s.paths.length > 0;
      case 'path.read': return lessonsFor(quest.subject).filter((l) => s.lessons[l.id]?.read).length;
      case 'path.check': return lessonsFor(quest.subject).some((l) => s.lessons[l.id]?.passed);
      case 'path.place': return placesFor(quest.subject).some((p) => s.places[p]);
      case 'chronos.moments': return Object.keys(s.moments).length;
      case 'chronos.follow': return s.followed;
      case 'forge.cells': return s.forge.length;
      case 'forge.comb': return hasComb(s.forge);
      case 'tongues.words': return Object.keys(s.words).length;
      case 'sense.on': return s.sense.on;
      case 'sense.room': return s.sense.room;
      default: return false;
    }
  }

  function objectiveView(quest, obj) {
    const value = objectiveValue(quest, obj);
    const goal = obj.goal ?? null;
    const done = goal ? value >= goal : Boolean(value);
    return { id: obj.id, text: obj.text, hint: obj.hint ?? '', goal, value: goal ? Math.min(value, goal) : null, done };
  }

  function isUnlocked(quest) {
    if (quest.unlock === 'start') return true;
    if (quest.unlock === 'path') return s.paths.includes(quest.subject);
    if (quest.unlock === 'foundations') return isDone(questById('foundations'));
    return false;
  }
  function isDone(quest) {
    return isUnlocked(quest) && quest.objectives.every((o) => objectiveView(quest, o).done);
  }

  function questView(id) {
    const quest = questById(id);
    if (!quest) return null;
    const unlocked = isUnlocked(quest);
    const objectives = quest.objectives.map((o) => objectiveView(quest, o));
    const done = unlocked && objectives.every((o) => o.done);
    return {
      id: quest.id,
      title: quest.title,
      desc: quest.desc,
      reward: quest.reward,
      subject: quest.subject ?? null,
      status: done ? 'done' : unlocked ? 'active' : 'locked',
      objectives,
      tracked: s.tracked === quest.id,
      lockedHint: quest.unlock !== 'path' ? 'Complete The Foundations to unlock.'
        : quest.subject === 'astronomy' ? 'Open Astronomy lessons from Hive Astra to begin this path.'
          : `Choose ${subjectById(quest.subject).name} on the subject bar to begin this path.`,
    };
  }

  // The next quest worth showing on the HUD: the newest path first, then the
  // rest in order.
  function nextQuest() {
    const paths = [...s.paths].reverse().map((p) => `path-${p}`);
    const order = [...paths, ...QUESTS.map((q) => q.id).filter((id) => !paths.includes(id))];
    return order.find((id) => questView(id).status === 'active') ?? null;
  }

  // Pay rewards, announce unlocks and move tracking on. A completion can
  // unlock quests that are already complete, so repeat until settled.
  function evaluate() {
    for (let round = 0; round < 6; round++) {
      let moved = false;
      for (const quest of QUESTS) {
        const view = questView(quest.id);
        if (view.status !== 'locked' && !s.announced[quest.id]) {
          s.announced[quest.id] = true;
          if (quest.unlock === 'foundations') notice(`New quest: ${quest.title}`, 'unlock');
          moved = true;
        }
        if (view.status === 'done' && !s.rewarded[quest.id]) {
          s.rewarded[quest.id] = true;
          notice(`Quest complete: ${quest.title} · +${quest.reward} XP`, 'quest');
          addXp(quest.reward, quest.title);
          emit('quest', view);
          moved = true;
        }
      }
      const tracked = questView(s.tracked);
      if (!tracked || tracked.status === 'locked' || (tracked.status === 'done' && s.rewarded[tracked.id])) {
        const next = nextQuest();
        if (next && next !== s.tracked) {
          s.tracked = next;
          emit('tracked', next);
          moved = true;
        }
      }
      if (!moved) break;
    }
  }

  // Foundations and anything already unlocked count as announced at start.
  for (const quest of QUESTS) if (quest.unlock === 'start') s.announced[quest.id] = true;
  evaluate();

  const api = {
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get data() { return s; },
    level: () => levelFor(s.xp),
    questView,
    questList: () => QUESTS.map((q) => questView(q.id)),
    trackedView: () => questView(s.tracked),
    placesFor,

    visit(navId) {
      if (!NAV.some((n) => n.id === navId)) return;
      s.nav = navId;
      if (!s.visited[navId]) {
        s.visited[navId] = true;
        addXp(XP.section, `First visit: ${NAV.find((n) => n.id === navId).label}`);
      }
      changed('visit', navId);
    },
    finishBriefing() {
      if (s.briefed) return;
      s.briefed = true;
      changed('briefing');
    },
    focus(subjectId) {
      if (!subjectById(subjectId) || s.focus === subjectId) return;
      s.focus = subjectId;
      changed('focus', subjectId);
    },
    choosePath(subjectId) {
      const subject = subjectById(subjectId);
      if (!subject) return false;
      s.focus = subjectId;
      if (s.paths.includes(subjectId)) { changed('focus', subjectId); return false; }
      s.paths.push(subjectId);
      notice(`New path: ${subject.name}`, 'unlock');
      s.announced[`path-${subjectId}`] = true;
      // Follow the new path on the HUD once The Foundations is behind you.
      if (questView('foundations').status === 'done' && s.rewarded.foundations) s.tracked = `path-${subjectId}`;
      changed('path', subjectId);
      if (questView(s.tracked)?.status === 'done') { s.tracked = `path-${subjectId}`; changed('tracked', s.tracked); }
      return true;
    },
    track(questId) {
      const view = questView(questId);
      if (!view || view.status === 'locked') return false;
      s.tracked = questId;
      changed('tracked', questId);
      return true;
    },
    readLesson(lessonId) {
      const lesson = LESSONS.find((l) => l.id === lessonId);
      if (!lesson) return;
      const entry = s.lessons[lessonId] ??= { read: false, passed: false, answered: null };
      if (entry.read) return;
      entry.read = true;
      addXp(XP.lesson, lesson.title);
      changed('lesson', lessonId);
    },
    answerCheck(lessonId, optionIndex) {
      const lesson = LESSONS.find((l) => l.id === lessonId);
      if (!lesson) return null;
      const entry = s.lessons[lessonId] ??= { read: true, passed: false, answered: null };
      const correct = optionIndex === lesson.check.answer;
      entry.answered = optionIndex;
      if (correct && !entry.passed) {
        entry.passed = true;
        addXp(XP.check, `Knowledge check: ${lesson.title}`);
      }
      changed('check', { lessonId, correct });
      return correct;
    },
    visitPlace(placeId) {
      if (!PLACES[placeId]) return;
      if (!s.places[placeId]) {
        s.places[placeId] = true;
        addXp(XP.place, PLACES[placeId].name);
      }
      s.location = placeId;
      changed('location', placeId);
    },
    returnToHub() {
      if (s.location === null) return;
      s.location = null;
      changed('location', null);
    },
    openMoment(momentId) {
      const moment = TIMELINE.find((t) => t.id === momentId);
      if (!moment || s.moments[momentId]) return;
      s.moments[momentId] = true;
      addXp(XP.moment, moment.title);
      changed('moment', momentId);
    },
    followMoment(momentId) {
      const moment = TIMELINE.find((t) => t.id === momentId);
      if (!moment) return;
      s.followed = true;
      if (!s.moments[momentId]) s.moments[momentId] = true;
      api.visitPlace(moment.place);
    },
    setForge(cells) {
      s.forge = [...new Set(cells)].slice(0, 400);
      changed('forge');
    },
    studyWord(wordId) {
      const word = WORDS.find((w) => w.id === wordId);
      if (!word || s.words[wordId]) return;
      s.words[wordId] = true;
      addXp(XP.word, word.en);
      changed('word', wordId);
    },
    sense({ on, room } = {}) {
      let any = false;
      if (on && !s.sense.on) { s.sense.on = true; any = true; }
      if (room && !s.sense.room) { s.sense.room = true; any = true; }
      if (any) changed('sense');
    },

    unreadNotices: () => s.notices.filter((n) => !n.read).length,
    notices: () => [...s.notices].reverse(),
    markNoticesRead() {
      if (!s.notices.some((n) => !n.read)) return;
      for (const n of s.notices) n.read = true;
      changed('notices');
    },
    messages: () => MESSAGES.map((m) => ({ ...m, read: Boolean(s.read[m.id]) })),
    unreadMessages: () => MESSAGES.filter((m) => !s.read[m.id]).length,
    markMessageRead(id) {
      if (s.read[id] || !MESSAGES.some((m) => m.id === id)) return;
      s.read[id] = true;
      changed('messages');
    },

    settings: () => ({ ...s.settings }),
    setSetting(key, value) {
      if (!(key in s.settings) || s.settings[key] === value) return;
      if (key === 'size' && !SIZES.includes(value)) return;
      if (key === 'world' && !worldById(value)) return;
      if (key === 'light' && !lightById(value)) return;
      s.settings[key] = value;
      changed('settings', { key, value });
    },
    reset() {
      const keep = s.settings;
      s = fresh();
      s.settings = keep;
      for (const quest of QUESTS) if (quest.unlock === 'start') s.announced[quest.id] = true;
      changed('reset');
    },
    flush() {
      clearTimeout(saveTimer);
      try { storage?.setItem(KEY, JSON.stringify(s)); } catch { /* fine */ }
    },
  };
  return api;
}

export { SUBJECTS };
