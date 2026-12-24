// COMBCORE client: finds the companion that served this page, pairs with it,
// and streams its live events. Shared by index.html and probe.html.
//
// Modes:
//   checking      first look, before init() resolves
//   offline       no companion (page served by something else): demo data
//   unpaired      companion found, pairing code needed
//   live          event stream connected
//   reconnecting  stream dropped; retrying on its own
//
// A copy of a page that is published on its own says so in its head: <meta name="combcore" content="none">. Nothing looks for a
// companion then, and the page need not offer what only a companion can do (possible is false).

const KEY_STORAGE = 'combcore.key';

function storageGet(k) {
  try { return localStorage.getItem(k); } catch { return null; }
}
function storageSet(k, v) {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch { /* private mode: pairing just won't be remembered */ }
}

// ?pair=123456 in the address pairs in one step (the companion prints that
// link). It is removed from the address bar straight away.
export function takePairCodeFromUrl() {
  const url = new URL(location.href);
  const code = url.searchParams.get('pair');
  if (!code) return null;
  url.searchParams.delete('pair');
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  return code.trim();
}

const fmt = (v) => {
  if (v instanceof Error) return `${v.name}: ${v.message}`;
  if (typeof v === 'string') return v;
  try { return JSON.stringify(v); } catch { return String(v); }
};

export function createCombCore() {
  const listeners = new Map();
  const possible = !globalThis.document?.querySelector('meta[name="combcore"][content="none"]');
  let key = storageGet(KEY_STORAGE) || '';
  let mode = 'checking';
  let source = null;
  let lastBeat = 0;
  let watchdog = null;
  let pingTimer = null;
  let status = null;
  let rtt = null;

  function emit(type, data) {
    for (const fn of listeners.get(type) ?? []) {
      try { fn(data); } catch (err) { console.error(err); }
    }
  }
  function setMode(next) {
    if (mode === next) return;
    mode = next;
    emit('mode', mode);
  }

  async function hello(k) {
    const res = await fetch(`/api/hello${k ? `?key=${encodeURIComponent(k)}` : ''}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`hello ${res.status}`);
    const body = await res.json();
    if (body.name !== 'COMBCORE') throw new Error('not COMBCORE');
    return body;
  }

  async function init() {
    if (!possible) { setMode('offline'); return mode; }
    const fromUrl = takePairCodeFromUrl();
    const candidate = fromUrl || key;
    let info;
    try {
      info = await hello(candidate);
    } catch {
      setMode('offline');
      return mode;
    }
    if (info.paired) {
      key = candidate;
      storageSet(KEY_STORAGE, key);
      connect();
    } else {
      if (fromUrl) emit('pair-failed', fromUrl);
      setMode('unpaired');
    }
    return mode;
  }

  // Resolves true when the code is right. Wrong codes count toward the
  // companion's lockout, so the UI should say so rather than retry blindly.
  async function pair(code) {
    const candidate = String(code ?? '').trim();
    if (!candidate) return false;
    const info = await hello(candidate);
    if (!info.paired) return false;
    key = candidate;
    storageSet(KEY_STORAGE, key);
    connect();
    return true;
  }

  function unpair() {
    source?.close();
    source = null;
    clearInterval(watchdog);
    clearInterval(pingTimer);
    key = '';
    storageSet(KEY_STORAGE, null);
    setMode('unpaired');
  }

  async function api(path, { method = 'GET', body } = {}) {
    const res = await fetch(path, {
      method,
      cache: 'no-store',
      headers: { 'x-combcore-key': key, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      source?.close();
      setMode('unpaired');
    }
    if (!res.ok) throw Object.assign(new Error(data.message || data.error || `HTTP ${res.status}`), { status: res.status, code: data.error });
    return data;
  }

  async function refreshStatus() {
    try {
      status = await api('/api/status');
      emit('status', status);
    } catch { /* the stream's own reconnect logic handles outages */ }
    return status;
  }

  async function ping() {
    const t0 = performance.now();
    try {
      await fetch('/api/hello', { cache: 'no-store' });
      rtt = Math.round(performance.now() - t0);
      emit('rtt', rtt);
    } catch { rtt = null; }
  }

  async function recheck() {
    try {
      const info = await hello(key);
      if (info.paired) connect();
      else { source?.close(); setMode('unpaired'); }
    } catch {
      setMode('reconnecting');
      setTimeout(recheck, 5000);
    }
  }

  function connect() {
    source?.close();
    setMode('reconnecting');
    source = new EventSource(`/api/events?key=${encodeURIComponent(key)}`);
    source.addEventListener('hello', () => {
      lastBeat = Date.now();
      setMode('live');
      refreshStatus();
      ping();
    });
    source.addEventListener('pulse', (e) => emit('pulse', JSON.parse(e.data)));
    source.addEventListener('heartbeat', (e) => {
      lastBeat = Date.now();
      emit('heartbeat', JSON.parse(e.data));
    });
    source.addEventListener('files-changed', (e) => emit('files-changed', JSON.parse(e.data)));
    source.onerror = () => {
      if (mode === 'live') setMode('reconnecting');
      // EventSource retries by itself, except after an HTTP error such as
      // 401 (the pairing code was reset on the PC). Then ask again.
      if (source.readyState === EventSource.CLOSED) recheck();
    };
    clearInterval(watchdog);
    watchdog = setInterval(() => {
      if (mode === 'live' && Date.now() - lastBeat > 15_000) connect();
    }, 5000);
    clearInterval(pingTimer);
    pingTimer = setInterval(() => { if (mode === 'live') ping(); }, 15_000);
  }

  // Headset console errors and warnings appear in the COMBCORE terminal on
  // the PC: debugging without a cable.
  let forwarding = false;
  const pending = [];
  let flushTimer = null;
  let worst = 'info';
  function flush() {
    flushTimer = null;
    if (!pending.length) return;
    const msg = pending.splice(0).join('\n');
    const level = worst;
    worst = 'info';
    if (mode !== 'live' && mode !== 'reconnecting') return;
    fetch('/api/log', {
      method: 'POST',
      keepalive: true,
      headers: { 'content-type': 'application/json', 'x-combcore-key': key },
      body: JSON.stringify({ level, msg }),
    }).catch(() => {});
  }
  function queue(level, parts) {
    pending.push(parts.map(fmt).join(' ').slice(0, 600));
    if (pending.length > 40) pending.splice(0, pending.length - 40);
    if (level === 'error' || (level === 'warn' && worst === 'info')) worst = level;
    flushTimer ??= setTimeout(flush, 400);
  }
  function forwardConsole() {
    if (forwarding) return;
    forwarding = true;
    for (const level of ['error', 'warn']) {
      const original = console[level].bind(console);
      console[level] = (...args) => { original(...args); queue(level, args); };
    }
    addEventListener('error', (e) => queue('error', [e.message, `(${e.filename?.split('/').pop()}:${e.lineno})`]));
    addEventListener('unhandledrejection', (e) => queue('error', ['unhandled rejection:', e.reason]));
  }

  return {
    init,
    pair,
    unpair,
    api,
    refreshStatus,
    forwardConsole,
    log: (...parts) => queue('info', parts),
    relayUrl: (room) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/relay?room=${encodeURIComponent(room)}&key=${encodeURIComponent(key)}`,
    on(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
      return () => listeners.set(type, listeners.get(type).filter((f) => f !== fn));
    },
    get mode() { return mode; },
    get possible() { return possible; }, // false on a published copy: no companion can ever answer
    get status() { return status; },
    get rtt() { return rtt; },
    get paired() { return mode === 'live' || mode === 'reconnecting'; },
  };
}
