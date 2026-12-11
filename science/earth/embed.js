// Earth Atlas · topic chooser + Hive Astra handoff (classic script, no network). Parameters read from the URL (query or hash):
//   embed=astra   hide the Academy page chrome and show "Back to Hive Astra"   (used when Hive Astra shows this page in a frame)
//   from=<url>    the Hive Astra page to return to (http/https only); needed for Back
//   view=lat,lon,d  and  time=ISO  and  layers=...   already read by main.js (camera, date and so sun direction, layers)
//   topic=geology|atmosphere|oceans|water|weather   turn on that topic's layers after load
// Messages sent to the parent frame (only to the origin of `from`): {type:'hive-astra:atlas-ready'} and {type:'hive-astra:back', state}.
(function () {
  var q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
  var P = function (k) { return q.get(k) || h.get(k); };
  var root = document.documentElement, embed = P('embed') === 'astra';
  var from = null; try { var u = new URL(P('from') || '', location.href); if (P('from') && /^https?:$/.test(u.protocol)) from = u; } catch (e) {}
  if (embed) root.classList.add('ea-embed'); if (from) root.classList.add('ea-from');
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('embed.css', document.currentScript.src).href; document.head.appendChild(css);

  // ---- topics. Layers are chosen by manifest category so layers added later appear automatically. -------------------------------------------
  // OCEANS SLOT: ids listed in OCEAN_ON are switched on for the Oceans topic (those that exist in the manifest). The ocean model layers
  // (PR #38, ocean-* ids) are owned elsewhere; to feature a new one, add its id here or set window.EarthAtlasTopics = { oceans: ['id', ...] } before this runs.
  var BASE = ['imagery', 'atmosphere', 'stars'];
  // Currents are off by default (Valentin, Dec 10, 2026): the Oceans topic turns on no current layers; the user switches them on in the Layers list.
  var OCEAN_ON = [];
  var TOPICS = [
    { id: 'geology', label: 'Geology', note: 'Plate boundaries, earthquakes and volcanoes: the restless ground under our feet.', cats: ['geology'] },
    { id: 'atmosphere', label: 'Atmosphere', note: 'The thin glowing layer of air that gives us weather, blue skies and breathable oxygen.', cats: ['atmosphere'] },
    { id: 'oceans', label: 'Oceans', note: 'The oceans, shown without currents for now. Turn on Surface ocean currents, Observed surface currents (OSCAR) and the other ocean layers in the Layers list.', cats: [], ids: function () { return (window.EarthAtlasTopics && window.EarthAtlasTopics.oceans) || OCEAN_ON; } },
    { id: 'water', label: 'Water', note: 'Rivers and lakes: how fresh water moves across the land.', cats: ['water'] },
    { id: 'weather', label: 'Weather', note: 'A teaching sketch of the global winds and pressure belts (not live weather).', cats: ['weather'] },
  ];
  var active = null;

  function back() {
    var E = window.__earth, st = null;
    try { var s = E.state(); st = { view: [s.view.lat, s.view.lon, s.view.d], time: s.time, layers: s.layers, topic: active }; } catch (e) {}
    if (from && window.parent !== window) { try { window.parent.postMessage({ type: 'hive-astra:back', state: st }, from.origin); return; } catch (e) {} }
    if (from) { from.searchParams.set('fromAtlas', '1'); if (st) from.searchParams.set('atlasTime', st.time); location.href = from.href; }
  }
  function ready() { if (window.parent !== window && from) { try { window.parent.postMessage({ type: 'hive-astra:atlas-ready' }, from.origin); } catch (e) {} } }

  function build() {
    var main = document.querySelector('.ea-main'); if (!main) return;
    var bar = document.createElement('div'); bar.className = 'ea-topics'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Learn about a topic');
    var bk = document.createElement('button'); bk.type = 'button'; bk.className = 'ea-btn ea-btn--gold ea-back'; bk.textContent = '\u2190 Back to Hive Astra'; bk.addEventListener('click', back); bar.appendChild(bk);
    var hd = document.createElement('span'); hd.className = 'ea-topics__h'; hd.textContent = 'Learn about'; bar.appendChild(hd);
    var note = document.createElement('p'); note.className = 'ea-topics__note'; note.setAttribute('aria-live', 'polite');
    TOPICS.forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'ea-chip'; b.dataset.topic = t.id; b.setAttribute('aria-pressed', 'false'); b.textContent = t.label;
      b.addEventListener('click', function () { setTopic(t.id); }); bar.appendChild(b);
    });
    bar.appendChild(note); main.insertBefore(bar, main.firstChild);
    window.__earthTopics = { TOPICS: TOPICS, BASE: BASE, set: setTopic, active: function () { return active; }, back: back };
  }
  function setTopic(id) {
    var E = window.__earth, t = TOPICS.filter(function (x) { return x.id === id; })[0]; if (!t) return;
    var note = document.querySelector('.ea-topics__note'); active = id;
    document.querySelectorAll('.ea-topics .ea-chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.topic === id)); });
    if (note) note.textContent = t.note;
    if (!E) { if (note) note.textContent = 'The 3D globe is not running on this device, so layers cannot be switched.'; return; }
    var all = E.lm.entries, cats = all.filter(function (e) { return t.cats.indexOf(e.category) >= 0; }).map(function (e) { return e.id; });
    var want = BASE.concat(cats, t.ids ? t.ids() : []).filter(function (x) { return !!E.lm.get(x); });
    all.forEach(function (e) { var on = want.indexOf(e.id) >= 0; if (on !== !!(e.enabled || e.wanted)) E.lm.setEnabled(e.id, on); });
    var row = document.querySelector('.ea-layer[data-layer="' + (cats[0] || want[want.length - 1]) + '"]'); if (row && row.scrollIntoView && !root.classList.contains('ea-embed')) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function init() {
    build();
    var E = window.__earth, t = P('topic');
    if (E && E.ready) E.ready.then(function () { if (t) setTopic(t); ready(); }); else ready();
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && from && embed) back(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
