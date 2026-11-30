/* Hive Academy dashboard — vanilla JS, all client-side. Progress lives in localStorage only. */
(function () {
  'use strict';
  var D = window.HA_DATA;
  var KEY = 'hiveAcademy.v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var icon = function (n, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + n + '"/></svg>'; };
  var fmt = function (n) { return n.toLocaleString('en-US'); };

  /* ---------- state ---------- */
  var state = load();
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') return { steps: s.steps || {}, lessons: s.lessons || {}, notifRead: !!s.notifRead, mailRead: !!s.mailRead }; } catch (e) {}
    return { steps: {}, lessons: {}, notifRead: false, mailRead: false };
  }
  var storageOk = true;
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { storageOk = false; } }
  function count(o) { return Object.keys(o).filter(function (k) { return o[k]; }).length; }
  function stepsDone() { return count(state.steps); }
  function questComplete() { return stepsDone() === D.quest.steps.length; }
  function absXp() {
    return D.BASE_LEVEL * D.LEVEL_CAP + D.BASE_XP + stepsDone() * D.quest.stepXp + (questComplete() ? D.quest.bonusXp : 0) + count(state.lessons) * D.LESSON_XP;
  }
  function levelInfo() { var a = absXp(); return { level: Math.floor(a / D.LEVEL_CAP), xp: a % D.LEVEL_CAP }; }

  /* ---------- toast ---------- */
  var toastT;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }

  /* ---------- render: HUD bits ---------- */
  function renderProfile() {
    var li = levelInfo();
    $('#lvl').textContent = 'Lv. ' + li.level;
    $('#xpTxt').textContent = fmt(li.xp) + ' / ' + fmt(D.LEVEL_CAP) + ' XP';
    $('#xpFill').style.width = (li.xp / D.LEVEL_CAP * 100).toFixed(2) + '%';
    var b = $('#xpBar'); b.setAttribute('aria-valuenow', li.xp); b.setAttribute('aria-valuetext', fmt(li.xp) + ' of ' + fmt(D.LEVEL_CAP) + ' XP, level ' + li.level);
  }

  function stepRow(s, idPrefix) {
    var on = !!state.steps[s.id];
    return '<li class="' + (on ? 'done' : '') + '"><label><input type="checkbox" data-step="' + s.id + '" id="' + idPrefix + s.id + '"' + (on ? ' checked' : '') + '><span class="circ" aria-hidden="true">' + icon('check') + '</span><span class="stxt">' + esc(s.label) + '</span></label></li>';
  }
  function renderSteps() {
    $('#steps').innerHTML = D.quest.steps.map(function (s) { return stepRow(s, 'q-'); }).join('');
  }

  function renderNav(route) {
    $('#navList').innerHTML = D.nav.map(function (n) {
      var cur = !n.external && route.nav === n.id;
      return '<li><a class="navitem' + (cur ? ' on' : '') + '" href="' + n.href + '"' + (cur ? ' aria-current="page"' : '') + (n.external ? ' target="_blank" rel="noopener"' : '') + '>' +
        icon(n.icon) + '<span>' + esc(n.label) + (n.external ? '<span class="sr"> (opens in a new tab)</span>' : '') + '</span>' + (n.external ? icon('ext', 'ext') : '') + '</a></li>';
    }).join('');
  }

  function renderSubjects(route) {
    $('#subjList').innerHTML = D.subjects.map(function (s, i) {
      var cur = route.subject === s.id;
      return '<li class="si si-' + i + '"><a href="#/subject/' + s.id + '"' + (cur ? ' aria-current="page" class="on"' : '') + '>' + icon(s.icon) + '<span>' + esc(s.label) + '</span></a></li>';
    }).join('');
  }

  function renderBadges() {
    $('#bellDot').hidden = state.notifRead; $('#mailDot').hidden = true;
  }

  /* ---------- views ---------- */
  function head(iconName, title, tag) {
    return '<header class="vhead">' + icon(iconName, 'vicon') + '<h2 tabindex="-1" id="vtitle">' + esc(title) + '</h2>' + (tag ? '<span class="tag">' + esc(tag) + '</span>' : '') + '</header>';
  }
  function back() { return '<a class="back" href="#/hub">' + icon('chev', 'flip') + '<span>Back to Hub</span></a>'; }

  function progressRing() { return stepsDone() + ' of ' + D.quest.steps.length + ' steps'; }

  var views = {
    quests: function () {
      var q = D.quest, done = stepsDone();
      return head('quests', 'Quests') + '<div class="vbody">' +
        '<article class="card"><h3>' + esc(q.title) + '</h3><p class="muted">' + esc(q.tagline) + '</p><p class="meta">' + progressRing() + (questComplete() ? ' · Complete' : '') + '</p><div class="mini"><span style="width:' + (done / q.steps.length * 100) + '%"></span></div><a class="btn" href="#/quest/foundations"><span>View Quest</span>' + icon('chev') + '</a></article>' +
        D.otherQuests.map(function (o) { return '<article class="card locked"><h3>' + icon('lock', 'inl') + esc(o.title) + '</h3><p class="muted">' + esc(o.desc) + '</p><p class="meta">Locked · sample quest</p></article>'; }).join('') +
        '</div>' + back();
    },
    questDetail: function () {
      var q = D.quest, done = stepsDone(), pct = done / q.steps.length * 100;
      return head('quests', q.title, questComplete() ? 'Complete' : 'In progress') + '<div class="vbody one">' +
        '<p class="lead">' + esc(q.desc) + '</p>' +
        '<div class="mini big" aria-hidden="true"><span style="width:' + pct + '%"></span></div><p class="meta">' + progressRing() + '</p>' +
        '<ul class="steps detail">' + q.steps.map(function (s) {
          return stepRow(s, 'd-').replace('</label>', '</label><p class="sdet">' + esc(s.detail) + (s.link ? ' <a href="' + s.link + '">Open a subject</a>' : '') + '</p>');
        }).join('') + '</ul>' +
        '<p class="reward"><strong>Rewards (demo values):</strong> +' + fmt(q.stepXp) + ' XP per step, +' + fmt(q.bonusXp) + ' XP for finishing the quest.</p>' +
        (questComplete() ? '<p class="done-msg">' + icon('check', 'inl') + ' Quest complete. Nice work, Explorer.</p>' : '') +
        '</div><div class="vfoot"><a class="back" href="#/quests">' + icon('chev', 'flip') + '<span>All quests</span></a></div>';
    },
    module: function (m, navId) {
      var n = D.nav.filter(function (x) { return x.id === navId; })[0];
      return head(n.icon, m.title, 'Placeholder') + '<div class="vbody one"><p class="lead">' + esc(m.blurb) + '</p>' +
        '<ul class="bul">' + m.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
        '<p class="note">This page is a placeholder. The real module is not built yet.</p></div>' + back();
    },
    atlas: function () {
      return head('atlas', 'Atlas', 'Opens in a new tab') + '<div class="vbody one"><p class="lead">The Scripture Atlas is a separate site with a 3D globe of places and journeys.</p>' +
        '<p><a class="btn" href="' + D.ATLAS_URL + '" target="_blank" rel="noopener"><span>Open the Atlas</span>' + icon('ext') + '</a></p></div>' + back();
    },
    subject: function (s) {
      var lessons = s.lessons.map(function (l) {
        var on = !!state.lessons[l.id];
        return '<li class="lesson' + (on ? ' done' : '') + '"><div><h4>' + esc(l.title) + '</h4><p class="muted">' + esc(l.desc) + (l.atlas ? ' <a href="' + D.ATLAS_URL + '" target="_blank" rel="noopener">Open the Atlas<span class="sr"> (new tab)</span></a>' : '') + '</p><p class="meta">~' + l.mins + ' min · sample lesson</p></div>' +
          '<button class="pill-btn" data-lesson="' + l.id + '" aria-pressed="' + on + '">' + (on ? icon('check', 'inl') + ' Done' : 'Mark complete +' + D.LESSON_XP + ' XP') + '</button></li>';
      }).join('');
      return head(s.icon, s.label, 'Sample content') + '<div class="vbody one"><p class="lead">' + esc(s.blurb) + '</p><ul class="lessons">' + lessons + '</ul>' +
        '<article class="card quest-sample"><h4>Sample quest: ' + esc(s.quest.title) + '</h4><p class="muted">' + esc(s.quest.desc) + (s.quest.atlas ? ' <a href="' + D.ATLAS_URL + '" target="_blank" rel="noopener">Open the Atlas<span class="sr"> (new tab)</span></a>' : '') + '</p></article>' +
        '<p class="note">Lessons and quests on this page are sample content for the demo.</p></div>' + back();
    }
  };

  /* ---------- router ---------- */
  function parse() {
    var h = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
    var a = h[0] || 'hub';
    if (a === 'hub') return { name: 'hub', nav: 'hub', title: 'Hub' };
    if (a === 'quests') return { name: 'quests', nav: 'quests', title: 'Quests' };
    if (a === 'quest') return { name: 'questDetail', nav: 'quests', title: D.quest.title };
    if (a === 'atlas') return { name: 'atlas', nav: 'atlas', title: 'Atlas' };
    if (a === 'subject') {
      var s = D.subjects.filter(function (x) { return x.id === h[1]; })[0];
      if (s) return { name: 'subject', subject: s.id, s: s, title: s.label, nav: null };
    }
    if (D.modules[a]) return { name: 'module', nav: a, m: D.modules[a], title: D.modules[a].title };
    return { name: 'hub', nav: 'hub', title: 'Hub', unknown: true };
  }

  var current = null, firstRender = true;
  function route() {
    var r = parse(); current = r;
    if (r.unknown && location.hash && location.hash !== '#/hub') { history.replaceState(null, '', '#/hub'); }
    document.body.setAttribute('data-route', r.name === 'hub' ? 'hub' : 'view');
    document.title = (r.name === 'hub' ? 'Hive Academy — The Discovery Hub' : r.title + ' · Hive Academy');
    closeAll();
    renderNav(r); renderSubjects(r);
    var v = $('#view');
    if (r.name !== 'hub') {
      var html = r.name === 'module' ? views.module(r.m, r.nav) : r.name === 'subject' ? views.subject(r.s) : views[r.name]();
      v.innerHTML = html; v.scrollTop = 0;
      v.setAttribute('aria-label', r.title);
      bindView();
    } else { v.innerHTML = ''; v.removeAttribute('aria-label'); }
    if (!firstRender) {
      var f = r.name === 'hub' ? $('#hubc') : $('#vtitle');
      if (f) { f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
      window.scrollTo(0, 0);
    }
    firstRender = false;
  }

  function refreshLive() {
    var ae = document.activeElement, aid = ae && ae.id;
    renderProfile(); renderSteps();
    if (aid && /^q-/.test(aid) && document.getElementById(aid)) document.getElementById(aid).focus({ preventScroll: true });
    if (current && current.name !== 'hub' && (current.name === 'quests' || current.name === 'questDetail' || current.name === 'subject')) {
      var v = $('#view'), top = v.scrollTop, active = document.activeElement, id = active && active.id, ld = active && active.getAttribute && active.getAttribute('data-lesson');
      v.innerHTML = current.name === 'subject' ? views.subject(current.s) : views[current.name]();
      v.scrollTop = top; bindView();
      var again = (id && document.getElementById(id)) || (ld && $('[data-lesson="' + ld + '"]', v));
      if (again) again.focus({ preventScroll: true });
    }
  }
  function bindView() { /* delegated listeners handle clicks; nothing to bind per render */ }

  /* ---------- actions ---------- */
  function changed(before) {
    var after = levelInfo().level; save(); refreshLive();
    if (after > before) toast('Level up! You are now Lv. ' + after + '.');
  }
  function toggleStep(id, on) {
    var before = levelInfo().level, wasDone = questComplete();
    if (on) state.steps[id] = true; else delete state.steps[id];
    changed(before);
    var label = D.quest.steps.filter(function (s) { return s.id === id; })[0].label;
    if (on && questComplete() && !wasDone) toast('Quest complete! +' + fmt(D.quest.bonusXp) + ' bonus XP.');
    else if (on) toast('+' + fmt(D.quest.stepXp) + ' XP — ' + label);
  }
  function toggleLesson(id) {
    var before = levelInfo().level;
    if (state.lessons[id]) delete state.lessons[id]; else { state.lessons[id] = true; }
    changed(before);
    if (state.lessons[id]) toast('+' + D.LESSON_XP + ' XP — sample lesson complete');
  }

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.matches && t.matches('input[data-step]')) toggleStep(t.getAttribute('data-step'), t.checked);
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-lesson]');
    if (b) { toggleLesson(b.getAttribute('data-lesson')); return; }
    var r = e.target.closest && e.target.closest('[data-reset]');
    if (r) { resetAll(); return; }
    // click outside popovers
    if (openPop && !e.target.closest('.pop') && !e.target.closest('.oct')) closePop();
  });
  function resetAll() {
    if (!window.confirm('Reset all demo progress on this device?')) return;
    state = { steps: {}, lessons: {}, notifRead: false, mailRead: false }; save(); renderBadges(); refreshLive(); toast('Progress reset.');
  }

  /* ---------- popovers (bell / mail) ---------- */
  var openPop = null;
  function popHtml(list, kind) {
    var read = kind === 'bell' ? state.notifRead : state.mailRead;
    return '<h3>' + (kind === 'bell' ? 'Notifications' : 'Messages') + '</h3><p class="tag">Sample content</p><ul>' +
      list.map(function (n) { return '<li class="' + (read ? 'read' : '') + '"><strong>' + esc(n.title) + '</strong><span>' + esc(n.text) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="popfoot"><button class="pill-btn" data-markread="' + kind + '">' + (read ? 'All read' : 'Mark all as read') + '</button><button class="pill-btn ghost" data-pclose>Close</button></div>';
  }
  function togglePop(kind) {
    var id = kind === 'bell' ? 'bellPanel' : 'mailPanel', btn = $(kind === 'bell' ? '#bellBtn' : '#mailBtn'), panel = $('#' + id);
    if (openPop === kind) { closePop(true); return; }
    closePop();
    panel.innerHTML = popHtml(kind === 'bell' ? D.notifications : D.messages, kind);
    panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); openPop = kind;
    var f = $('button', panel); if (f) f.focus();
  }
  function closePop(focusBack) {
    if (!openPop) return;
    var kind = openPop, btn = $(kind === 'bell' ? '#bellBtn' : '#mailBtn');
    $('#' + (kind === 'bell' ? 'bellPanel' : 'mailPanel')).hidden = true; btn.setAttribute('aria-expanded', 'false'); openPop = null;
    if (focusBack) btn.focus();
  }
  $('#bellBtn').addEventListener('click', function (e) { e.stopPropagation(); togglePop('bell'); });
  $('#mailBtn').addEventListener('click', function (e) { e.stopPropagation(); togglePop('mail'); });
  ['bellPanel', 'mailPanel'].forEach(function (id) {
    $('#' + id).addEventListener('click', function (e) {
      var m = e.target.closest('[data-markread]');
      if (m) { var k = m.getAttribute('data-markread'); if (k === 'bell') state.notifRead = true; else state.mailRead = true; save(); renderBadges(); $('#' + id).innerHTML = popHtml(k === 'bell' ? D.notifications : D.messages, k); $('button', $('#' + id)).focus(); }
      if (e.target.closest('[data-pclose]')) closePop(true);
    });
  });

  /* ---------- drawer (mobile nav) ---------- */
  function openDrawer() { document.body.classList.add('drawer'); $('#scrim').hidden = false; $('#menuBtn').setAttribute('aria-expanded', 'true'); var f = $('#navList a'); if (f) f.focus(); }
  function closeDrawer(focusBack) { if (!document.body.classList.contains('drawer')) return; document.body.classList.remove('drawer'); $('#scrim').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); if (focusBack) $('#menuBtn').focus(); }
  function closeAll() { closePop(); closeDrawer(); }
  $('#menuBtn').addEventListener('click', function () { document.body.classList.contains('drawer') ? closeDrawer(true) : openDrawer(); });
  $('#navClose').addEventListener('click', function () { closeDrawer(true); });
  $('#scrim').addEventListener('click', function () { closeDrawer(false); });
  $('#navList').addEventListener('click', function (e) { if (e.target.closest('a')) closeDrawer(false); });
  document.addEventListener('keydown', function (e) {
    if (hintOpen) {
      if (e.key === 'Escape') { e.preventDefault(); dismissHint(true); return; }
      if (e.key === 'Tab') {
        var f = $$('#desktopHint button, #desktopHint [href], #desktopHint [tabindex]:not([tabindex="-1"])');
        if (!f.length) { e.preventDefault(); $('#hintContinue').focus(); return; }
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    if (e.key === 'Escape') { if (openPop) { closePop(true); } else if (document.body.classList.contains('drawer')) { closeDrawer(true); } }
    // simple focus trap for the drawer
    if (e.key === 'Tab' && document.body.classList.contains('drawer')) {
      var f = $$('#nav a, #nav button'); if (!f.length) return; var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- compass ---------- */
  $('#compass').addEventListener('click', function () {
    var n = $('#needle'); n.classList.remove('spin'); void n.getBoundingClientRect(); n.classList.add('spin');
    setTimeout(function () { n.classList.remove('spin'); }, 2300);
  });

  /* ---------- stage scaling (desktop HUD mode) ---------- */
  var mq = window.matchMedia('(min-width:1000px) and (min-aspect-ratio:5/4)');
  function fit() {
    var r = document.documentElement;
    if (!mq.matches) { r.style.removeProperty('--s'); r.style.removeProperty('--ox'); r.style.removeProperty('--oy'); return; }
    var w = window.innerWidth, h = window.innerHeight, s = Math.min(w / 1672, h / 941);
    r.style.setProperty('--s', s.toFixed(4)); r.style.setProperty('--ox', ((w - 1672 * s) / 2).toFixed(1) + 'px'); r.style.setProperty('--oy', ((h - 941 * s) / 2).toFixed(1) + 'px');
  }
  window.addEventListener('resize', function () { fit(); if (window.HAGlobe) HAGlobe.redraw(); });
  fit();

  /* ---------- decorative SVG generation ---------- */
  (function deco() {
    var ns = 'http://www.w3.org/2000/svg';
    function ribbon(g, x1, y1, x2, y2, w, o) { var l = document.createElementNS(ns, 'path'); l.setAttribute('d', 'M' + x1 + ' ' + y1 + ' Q' + ((x1 + x2) / 2 + (x2 > x1 ? 18 : -18)) + ' ' + ((y1 + y2) / 2 - 10) + ' ' + x2 + ' ' + y2); l.setAttribute('stroke-width', w); l.setAttribute('opacity', o); g.appendChild(l); }
    function line(g, x1, y1, x2, y2, w, o) { var l = document.createElementNS(ns, 'path'); l.setAttribute('d', 'M' + x1 + ' ' + y1 + ' Q' + ((x1 + x2) / 2) + ' ' + (Math.min(y1, y2) - 14) + ' ' + x2 + ' ' + y2); l.setAttribute('stroke-width', w); l.setAttribute('opacity', o); g.appendChild(l); }
    var L = $('#wings-l'), R = $('#wings-r'), i;
    for (i = 0; i < 16; i++) {
      var o = (0.9 - i * 0.045).toFixed(2);
      ribbon(L, 362 + i * 9, 30 + i * 4.4, 440 + i * 3.4, 128 + i * 1.8, 1, o);
      ribbon(R, 1310 - i * 9, 30 + i * 4.4, 1232 - i * 3.4, 128 + i * 1.8, 1, o);
    }
    var hp = $('#hexpat'), ns2 = '', r = 17, x, y, rowH = r * 1.5, colW = r * Math.sqrt(3);
    for (y = 0; y < 8; y++) for (x = 0; x < 6; x++) {
      var cx = x * colW + (y % 2 ? colW / 2 : 0) + 10, cy = y * rowH + 12, pts = [];
      for (var k = 0; k < 6; k++) { var a = Math.PI / 180 * (60 * k - 30); pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)); }
      if ((x + y * 2) % 3 !== 0 || y > 1) ns2 += '<polygon points="' + pts.join(' ') + '"/>';
    }
    hp.innerHTML = ns2;
  })();

  /* ---------- desktop hint (phones / small touch screens) ---------- */
  var HINT_KEY = 'hiveAcademy.desktopHint.v1';
  var hintOpen = false;
  function isSmallTouchDevice() {
    var small = window.innerWidth < 900;
    var coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    var ua = /Mobi|Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
    return small && (coarse || ua);
  }
  function hintDismissed() {
    try { return localStorage.getItem(HINT_KEY) === '1'; } catch (e) { return false; }
  }
  function showHint() {
    var el = $('#desktopHint'); if (!el) return;
    el.hidden = false; hintOpen = true;
    document.body.classList.add('hint-open');
    document.documentElement.classList.remove('hint-pending');
    $('#stage').setAttribute('aria-hidden', 'true');
    if (window.HAGlobe) HAGlobe.pause(true);
    var btn = $('#hintContinue');
    requestAnimationFrame(function () { (btn || el.querySelector('.hint-card')).focus(); });
  }
  function dismissHint() {
    if (!hintOpen && $('#desktopHint').hidden) { document.documentElement.classList.remove('hint-pending'); return; }
    try { localStorage.setItem(HINT_KEY, '1'); } catch (e) {}
    hintOpen = false;
    $('#desktopHint').hidden = true;
    document.body.classList.remove('hint-open');
    document.documentElement.classList.remove('hint-pending');
    $('#stage').removeAttribute('aria-hidden');
    if (window.HAGlobe) HAGlobe.pause(false);
    var next = $('#menuBtn');
    if (next && next.offsetParent !== null) next.focus();
    else { var skip = $('.skip'); if (skip) skip.focus(); }
  }
  function maybeShowHint() {
    if (hintDismissed() || !isSmallTouchDevice()) {
      document.documentElement.classList.remove('hint-pending');
      $('#desktopHint').hidden = true;
      hintOpen = false;
      return;
    }
    showHint();
  }
  $('#hintContinue').addEventListener('click', function () { dismissHint(); });

  /* ---------- go ---------- */
  renderProfile(); renderSteps(); renderBadges();
  window.addEventListener('hashchange', route);
  route();
  maybeShowHint();
  if (!storageOk) { /* private mode etc: still works for the session */ }
})();
