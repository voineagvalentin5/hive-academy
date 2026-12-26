// Which pages the Academy HUD can show without leaving VR, and how.
//
// A web page opens in the Quest Browser, a separate window: the immersive session ends first. The page layer keeps you in the session
// instead. A page of the lab's own sites is shown here, either by an adapter (a floating-panel version of that page's own
// interactive, see adapters.js) or by the reader (the page's words, pictures and links). Anything else, another site or a file that is
// not a page, is "external": it still needs the Quest Browser, and the HUD says so before it takes you out. The HUD's own page on the
// Academy site (/vr/) is the one page nobody in here needs to open: a link to it goes to the Hub.

import { ADAPTERS } from './adapters.js';

export const ACADEMY = 'https://academy.codex-hive.com/';
export const ACADEMY_HOST = 'academy.codex-hive.com';
export const HUD_PATH = '/vr/'; // where the Academy site publishes this HUD

// Only the lab's own sites, over https, are read inside the session: the reader fetches what it is shown, so it stays on hosts the lab runs.
const HOST = /(^|\.)codex-hive\.com$/i;
// Files that are not pages. The reader cannot show them, so they count as external.
const FILE = /\.(pdf|zip|exe|msi|dmg|apk|png|jpe?g|gif|webp|svg|ico|mp3|mp4|webm|wav|ogg|glb|gltf|json|csv|txt|xml|css|js|mjs|woff2?)$/i;

/** True for a URL on one of the lab's own sites (what the reader may fetch). */
export const isLabHost = (url) => url.protocol === 'https:' && HOST.test(url.hostname);

/** An address the HUD may show in the session, as a URL without its fragment; or null. */
export function normalize(href, base = ACADEMY) {
  if (!String(href ?? '').trim()) return null; // an empty address would otherwise mean "this page"
  let url;
  try { url = new URL(String(href).trim(), base); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  if (!HOST.test(url.hostname)) return null;
  if (FILE.test(url.pathname)) return null;
  url.hash = '';
  return url;
}

const folder = (path) => path.replace(/index\.html?$/i, '').replace(/\/?$/, '/'); // "/math/balance" and "/math/balance/index.html" are one page

/** The adapter for a page of the Academy site, or null. */
export function adapterFor(url) {
  if (url.hostname !== ACADEMY_HOST) return null;
  const path = folder(url.pathname);
  return ADAPTERS.find((a) => a.path === path) ?? null;
}

/** How to show a link: { kind: 'adapter', url, adapter } | { kind: 'reader', url } | { kind: 'hub', url } | { kind: 'external', href }. */
export function resolve(href, base = ACADEMY) {
  const url = normalize(href, base);
  if (!url) return { kind: 'external', href: String(href) };
  if (url.hostname === ACADEMY_HOST && folder(url.pathname) === HUD_PATH) return { kind: 'hub', url };
  const adapter = adapterFor(url);
  return adapter ? { kind: 'adapter', url, adapter } : { kind: 'reader', url };
}

/** True when the page can be shown without leaving the session. */
export const canOpenInVr = (href, base = ACADEMY) => resolve(href, base).kind !== 'external';

// Pages whose main thing the reader cannot show, because it runs on the page itself: a VR scene with a session of its own, or a model in 3D
// or on a canvas. The reader shows the lesson's guide and what is written on the page, says so, and offers the Quest Browser for the rest.
const VR_SCENE = [
  /^\/(tour|walkthrough)\//, /^\/history\/(?!ancient-israel\/)[^/]+\//, /^\/science\/(aqueduct|earth)\//,
  /^\/science\/oceans\/(digital-ocean|immersion|immersive-ocean)\b/, /^\/science\/biology\/cellular-atlas\b/, /^\/science\/matter\/optics\/[a-z]+\.html$/,
  /^\/math\/[a-z-]+\/[a-z]+3d\b/, /^\/ai\/surround-studio\//,
];
const LIVE_MODEL = [
  /^\/science\/(structures|honeycomb|geology|atmosphere|oceans|biology|sand-sphere)\//, /^\/science\/matter\/[^/]+\//, /^\/languages\/cuneiform\//, /^\/math\/bloom\//,
];

/** 'vr' for a page with a VR scene of its own, 'model' for one with a live model, null for a page that is words and pictures. */
export function sceneOf(url) {
  if (url.hostname !== ACADEMY_HOST) return null;
  if (VR_SCENE.some((re) => re.test(url.pathname))) return 'vr';
  return LIVE_MODEL.some((re) => re.test(url.pathname)) ? 'model' : null;
}
