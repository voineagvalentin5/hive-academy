// codex-hive.com in the headset. The lab's sites are static pages that allow
// other pages to read them, so the Academy reads the live list of apps and
// Academy modules straight from the site (and keeps a copy for next time),
// and falls back to a built-in list when the site can't be reached.
//
// What opening a thing means on a Quest is decided here too: a web page opens
// in the Quest Browser (the headset's own web window, so the immersive view
// ends first), a Windows app can't run on a Quest at all, and either can be
// sent to the paired PC's browser.

export const SITE = {
  name: 'Codex Hive Labs',
  home: 'https://codex-hive.com/',
  academy: 'https://academy.codex-hive.com/',
};

const CACHE_KEY = 'hiveacademy.site.v1';
const STALE_AFTER = 6 * 3600_000; // look again after six hours (and always when asked)

// The list as the site had it on 28 November 2026, for when it can't be read.
export const FALLBACK = [
  { id: 'astra', name: 'Hive Astra', tagline: 'A Hive Academy experience', blurb: 'Explore the solar system with textured planets, real NASA Earth imagery, and live space-weather signals.', status: 'Live', url: 'https://astra.codex-hive.com/' },
  { id: 'babble', name: 'Hive-Babble', tagline: 'Windows app', blurb: 'A free Windows app that translates text on your screen into English, right where you’re reading it.', status: 'Live', url: 'https://babble.codex-hive.com/' },
  { id: 'scribe', name: 'Hive Scribe', tagline: 'Interlinear Bible study', blurb: 'Read the whole Bible with Hebrew, Greek (LXX), Aramaic Targum and Latin Vulgate side by side. Works on phone and offline.', status: 'Live', url: 'https://scribe.codex-hive.com/' },
  { id: 'atlas', name: 'Scripture Atlas', tagline: 'Bible places on a globe', blurb: 'Explore the places of the Bible on an interactive globe, with KJV verses for each place.', status: 'Live', url: 'https://atlas.codex-hive.com/' },
  { id: 'newz', name: 'Hive Buzz Newz', tagline: 'Daily edition', blurb: 'A daily AI-written news edition with source links for review and clear Confirmed and Developing labels.', status: 'Live', url: 'https://newz.codex-hive.com/' },
  { id: 'ero', name: 'Earth Resonance Observatory', tagline: 'Space-weather monitor', blurb: 'Live NOAA space-weather data and a 3D view of the Schumann resonance spectrum from the Tomsk observatory.', status: 'Live', url: 'https://ero.codex-hive.com/' },
  { id: 'rosetta', name: 'Rosetta Logos', tagline: 'Hive Academy (Languages)', blurb: 'A Hive Academy module: an interactive look at how languages share a shape of meaning. Preliminary, and not peer-reviewed.', status: 'Preview', url: 'https://academy.codex-hive.com/modules/rosetta-logos/' },
  { id: 'kids-bible', name: 'Hive Kids Bible', tagline: 'Hive Academy', blurb: 'A Hive Academy module for kids: Bible story cards and verse games, with stars saved only on your device. No accounts.', status: 'Preview', url: 'https://academy.codex-hive.com/modules/scripture-memory/' },
  { id: 'phonics', name: 'Hive Phonics', tagline: 'For little readers, ages 3 to 6', blurb: 'Letter sounds from A to Z with a picture word for each, and a bee that slides sounds together to read words. No accounts and no ads.', status: 'Preview', url: 'https://academy.codex-hive.com/modules/phonics/' },
].map((item) => ({ ...item, emblem: null, platform: platformOf(item) }));

const ALIASES = { 'rosetta-logos': 'rosetta', 'scripture-memory': 'kids-bible' };

// A short, stable name for an item: its subdomain, or the last part of its
// path for the Academy's modules.
export function idFor(href) {
  let url;
  try { url = new URL(href); } catch { return null; }
  const host = url.hostname.split('.');
  if (host.length > 2 && host[0] !== 'www' && host[0] !== 'academy') return host[0];
  const last = url.pathname.split('/').filter(Boolean).pop() ?? host[0];
  return ALIASES[last] ?? last;
}

// "web" opens in a browser; "windows" is an app for a PC.
export function platformOf(item) {
  return /\bwindows (app|program|software)\b/i.test(`${item.tagline ?? ''} ${item.blurb ?? ''}`) ? 'windows' : 'web';
}

const clean = (node) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
const absolute = (src, base) => { try { return src ? new URL(src, base).href : null; } catch { return null; } };

// The home page's "Apps from the Hive" cards.
export function parseHome(html, base = SITE.home) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = [];
  for (const card of doc.querySelectorAll('#apps a.card[href]')) {
    const url = absolute(card.getAttribute('href'), base);
    const name = clean(card.querySelector('h3'));
    if (!url || !name || !/^https:/.test(url)) continue;
    const item = {
      id: idFor(url),
      name,
      tagline: clean(card.querySelector('.tagline')),
      blurb: clean(card.querySelector('p')),
      status: clean(card.querySelector('.badge')) || 'Live',
      url,
      emblem: absolute(card.querySelector('img.app-icon')?.getAttribute('src'), base),
    };
    out.push({ ...item, platform: platformOf(item) });
  }
  return out;
}

// The Academy page's modules: "Here now" and previews.
export function parseAcademy(html, base = SITE.academy) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = [];
  for (const card of doc.querySelectorAll('a.astra[href]')) {
    const url = absolute(card.getAttribute('href'), base);
    const name = clean(card.querySelector('h3'));
    if (!url || !name || !/^https:/.test(url)) continue;
    const eyebrow = clean(card.querySelector('.eyebrow'));
    const [first, ...rest] = eyebrow.split('·').map((part) => part.trim()).filter(Boolean);
    const preview = /^preview$/i.test(first ?? '');
    const item = {
      id: idFor(url),
      name,
      tagline: (preview ? rest.join(' · ') : eyebrow) || 'Hive Academy',
      blurb: clean(card.querySelector('p')),
      status: preview ? 'Preview' : 'Live',
      url,
      emblem: absolute(card.querySelector('img')?.getAttribute('src'), base),
    };
    out.push({ ...item, platform: platformOf(item) });
  }
  return out;
}

// The home page's list first (it is the lab's own order), then any Academy
// module it doesn't have. Where both have one, the home page's wording wins
// and the Academy's (smaller) emblem is used.
export function mergeCatalog(home, academy) {
  const items = home.map((item) => ({ ...item }));
  for (const mod of academy) {
    const same = items.find((item) => item.id === mod.id || item.url === mod.url);
    if (same) same.emblem = mod.emblem ?? same.emblem;
    else items.push(mod);
  }
  return items;
}

// What opening an item means on a Quest, in plain words.
export function questNote(item, { paired = false, host = new URL(item.url).hostname, inVr = false, hasPc = true } = {}) {
  if (inVr && item.platform !== 'windows') {
    return {
      kind: 'vr',
      lines: [`Opens ${host} right here, in VR. You stay in the 3D view, and Back returns you to this list.`],
    };
  }
  if (item.platform === 'windows') {
    return {
      kind: 'pc',
      lines: [paired
        ? `${item.name} is a Windows app, so it can\u2019t run on a Quest. Send its page to your PC to get it there.`
        : hasPc
          ? `${item.name} is a Windows app, so it can\u2019t run on a Quest. Pair with COMBCORE to send its page to your PC.`
          : `${item.name} is a Windows app, so it can\u2019t run on a Quest. Open ${host} on a PC to get it.`],
    };
  }
  return {
    kind: 'browser',
    lines: [`Opens ${host} in the Quest Browser. The 3D view closes first; Back returns you here.`],
  };
}

export function createSite({ storage = globalThis.localStorage, fetchImpl = globalThis.fetch?.bind(globalThis), now = Date.now } = {}) {
  const listeners = new Set();
  let items = FALLBACK;
  let source = 'built-in'; // 'live' | 'saved' | 'built-in'
  let fetchedAt = 0;
  let loading = false;
  let failed = null;

  try {
    const saved = JSON.parse(storage?.getItem(CACHE_KEY) ?? 'null');
    if (saved && Array.isArray(saved.items) && saved.items.length && saved.items.every((i) => i && typeof i.name === 'string' && /^https:/.test(i.url ?? ''))) {
      items = saved.items;
      fetchedAt = Number(saved.fetchedAt) || 0;
      source = 'saved';
    }
  } catch { /* nothing saved, or unreadable */ }

  const emit = () => { for (const fn of listeners) { try { fn(); } catch (err) { console.error(err); } } };
  async function get(url) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 9000) : null;
    try {
      const res = await fetchImpl(url, { mode: 'cors', cache: 'no-cache', credentials: 'omit', signal: ctl?.signal });
      if (!res.ok) throw new Error(`${url} answered ${res.status}`);
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  }

  const site = {
    SITE,
    get items() { return items; },
    get source() { return source; },
    get fetchedAt() { return fetchedAt; },
    get loading() { return loading; },
    get failed() { return failed; },
    find: (id) => items.find((item) => item.id === id) ?? null,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    // Read the site again. Resolves to where the list came from.
    async refresh() {
      if (loading) return source;
      loading = true;
      failed = null;
      emit();
      try {
        const [home, academy] = await Promise.allSettled([get(SITE.home), get(SITE.academy)]);
        const apps = home.status === 'fulfilled' ? parseHome(home.value) : [];
        const mods = academy.status === 'fulfilled' ? parseAcademy(academy.value) : [];
        if (apps.length < 2) throw new Error(home.status === 'rejected' ? home.reason?.message ?? 'no answer' : 'the list was not where it used to be');
        items = mergeCatalog(apps, mods);
        source = 'live';
        fetchedAt = now();
        try { storage?.setItem(CACHE_KEY, JSON.stringify({ fetchedAt, items })); } catch { /* private mode */ }
      } catch (err) {
        failed = String(err?.message ?? err);
      } finally {
        loading = false;
        emit();
      }
      return source;
    },
    // Look again unless it was read recently.
    ensure() {
      if (source === 'live' && now() - fetchedAt < STALE_AFTER) return Promise.resolve(source);
      return site.refresh();
    },
  };
  return site;
}
