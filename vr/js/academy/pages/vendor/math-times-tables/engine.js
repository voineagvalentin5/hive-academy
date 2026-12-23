/* Multiplication Trainer rules. No DOM, no network. Used by the page and by node tests. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HiveTimes = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var TABLES = 12;
  var FACTS = 12;
  var TOTAL = TABLES * FACTS;
  var FAST_MS = 3000;
  var MASTER_FAST = 2;
  var SPEED_MS = 60000;
  var CHALLENGE_PENALTY = 50;

  function key(a, b) { return a + "x" + b; }

  function clampTables(list) {
    var seen = {};
    var out = [];
    (list || []).forEach(function (n) {
      n = +n;
      if (n >= 1 && n <= TABLES && n === (n | 0) && !seen[n]) {
        seen[n] = 1;
        out.push(n);
      }
    });
    out.sort(function (a, b) { return a - b; });
    return out;
  }

  function emptyFact() {
    return { ok: 0, miss: 0, fast: 0, msSum: 0, n: 0, lastMs: 0 };
  }

  function factOf(facts, a, b) {
    var rec = facts && facts[key(a, b)];
    if (!rec || typeof rec !== "object") return emptyFact();
    return {
      ok: rec.ok | 0,
      miss: rec.miss | 0,
      fast: rec.fast | 0,
      msSum: Number(rec.msSum) || 0,
      n: rec.n | 0,
      lastMs: Number(rec.lastMs) || 0
    };
  }

  function weightOf(a, b, facts, mode) {
    var rec = factOf(facts, a, b);
    var avg = rec.n ? rec.msSum / rec.n : 0;
    var w = 1;
    if (rec.miss > 0 && rec.ok === 0) w += 4;
    else if (rec.miss > rec.ok) w += 3;
    else if (rec.miss > 0) w += 2;
    if (rec.n && avg >= FAST_MS) w += 2;
    else if (rec.lastMs >= FAST_MS) w += 1;
    if (rec.fast < MASTER_FAST) w += 1;
    if (mode === "challenge") {
      if (b >= 7) w += 2;
      if (a >= 7) w += 1;
    }
    return w;
  }

  function pickQuestion(opts) {
    opts = opts || {};
    var tables = clampTables(opts.tables);
    var facts = opts.facts || {};
    var mode = opts.mode || "practice";
    var lastKey = opts.lastKey || "";
    var rng = opts.rng || Math.random;
    if (!tables.length) return null;
    var items = [];
    tables.forEach(function (a) {
      var b;
      for (b = 1; b <= FACTS; b++) {
        items.push({ a: a, b: b, key: key(a, b), w: weightOf(a, b, facts, mode) });
      }
    });
    if (items.length > 1 && lastKey) {
      var other = items.some(function (it) { return it.key !== lastKey && it.w > 0; });
      if (other) items.forEach(function (it) { if (it.key === lastKey) it.w = 0; });
    }
    var total = 0;
    items.forEach(function (it) { total += it.w; });
    var chosen = null;
    if (total > 0) {
      var r = rng() * total;
      var i;
      for (i = 0; i < items.length; i++) {
        r -= items[i].w;
        if (r < 0) { chosen = items[i]; break; }
      }
    }
    if (!chosen) {
      for (var j = items.length - 1; j >= 0; j--) {
        if (items[j].w > 0) { chosen = items[j]; break; }
      }
    }
    if (!chosen) chosen = items[0];
    return { a: chosen.a, b: chosen.b, key: chosen.key };
  }

  function scoreAnswer(opts) {
    opts = opts || {};
    var correct = !!opts.correct;
    var ms = Math.max(0, Number(opts.ms) || 0);
    var streak = Math.max(0, opts.streak | 0);
    var score = Math.max(0, Number(opts.score) || 0);
    var mode = opts.mode || "practice";
    var hinted = !!opts.hinted;
    if (!correct) {
      var pen = mode === "challenge" ? CHALLENGE_PENALTY : 0;
      var dropped = Math.max(0, score - pen);
      return { delta: dropped - score, score: dropped, streak: 0, fast: false };
    }
    var base = mode === "challenge" ? 160 : mode === "speed" ? 120 : 100;
    var speedBonus = 0;
    if (!hinted) {
      if (ms < 1500) speedBonus = 50;
      else if (ms < FAST_MS) speedBonus = 25;
    }
    var nextStreak = streak + 1;
    var streakBonus = Math.min(nextStreak, 12) * 10;
    if (hinted) streakBonus = Math.min(streakBonus, 10);
    var add = base + speedBonus + streakBonus;
    return { delta: add, score: score + add, streak: nextStreak, fast: !hinted && ms < FAST_MS };
  }

  function applyResult(facts, q, result) {
    var next = {};
    var src = facts || {};
    Object.keys(src).forEach(function (k) { next[k] = src[k]; });
    var prev = factOf(src, q.a, q.b);
    var rec = {
      ok: prev.ok,
      miss: prev.miss,
      fast: prev.fast,
      msSum: prev.msSum + Math.max(0, Number(result.ms) || 0),
      n: prev.n + 1,
      lastMs: Math.max(0, Number(result.ms) || 0)
    };
    if (result.correct) {
      rec.ok += 1;
      if (result.fast) rec.fast += 1;
    } else {
      rec.miss += 1;
    }
    next[q.key || key(q.a, q.b)] = rec;
    return next;
  }

  function tableState(facts, table) {
    var any = false;
    var masteredFacts = 0;
    var b;
    for (b = 1; b <= FACTS; b++) {
      var rec = factOf(facts, table, b);
      if (rec.ok + rec.miss > 0) any = true;
      if (rec.fast >= MASTER_FAST) masteredFacts += 1;
    }
    if (masteredFacts === FACTS) return "mastered";
    if (any) return "progress";
    return "new";
  }

  function masterySummary(facts) {
    var mastered = 0, progress = 0, fresh = 0, t;
    for (t = 1; t <= TABLES; t++) {
      var s = tableState(facts, t);
      if (s === "mastered") mastered++;
      else if (s === "progress") progress++;
      else fresh++;
    }
    var factsMastered = 0, a, b;
    for (a = 1; a <= TABLES; a++) {
      for (b = 1; b <= FACTS; b++) {
        if (factOf(facts, a, b).fast >= MASTER_FAST) factsMastered++;
      }
    }
    return {
      mastered: mastered,
      progress: progress,
      fresh: fresh,
      total: TABLES,
      factsMastered: factsMastered,
      pct: Math.round(factsMastered / TOTAL * 100)
    };
  }

  function progressCount(facts) {
    var n = 0, a, b;
    for (a = 1; a <= TABLES; a++) {
      for (b = 1; b <= FACTS; b++) {
        if (factOf(facts, a, b).ok > 0) n++;
      }
    }
    return { done: n, total: TOTAL, pct: Math.round(n / TOTAL * 100) };
  }

  function speedRemaining(startedAt, now, limit) {
    limit = limit == null ? SPEED_MS : limit;
    if (startedAt == null) return limit;
    return Math.max(0, limit - (now - startedAt));
  }

  function speedEnded(startedAt, now, limit) {
    return startedAt != null && speedRemaining(startedAt, now, limit) === 0;
  }

  function bestSpeed(prev, roundScore, ended) {
    prev = Math.max(0, prev | 0);
    if (!ended) return prev;
    return Math.max(prev, Math.max(0, roundScore | 0));
  }

  function heatCell(facts, a, b) {
    var rec = factOf(facts, a, b);
    var attempts = rec.ok + rec.miss;
    if (!attempts) return { attempts: 0, accuracy: null, avgMs: null };
    return {
      attempts: attempts,
      accuracy: rec.ok / attempts,
      avgMs: rec.n ? rec.msSum / rec.n : null
    };
  }

  function pushRecent(list, item, limit) {
    limit = limit || 5;
    return [item].concat(list || []).slice(0, limit);
  }

  function formatMs(ms) {
    ms = Math.max(0, Number(ms) || 0);
    if (ms < 10000) return (Math.round(ms / 100) / 10).toFixed(1) + "s";
    return Math.round(ms / 1000) + "s";
  }

  function formatClock(ms) {
    var s = Math.ceil(Math.max(0, Number(ms) || 0) / 1000);
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function formatScore(n) {
    n = Math.max(0, Math.round(Number(n) || 0));
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function chartReadout(a, b) {
    return a + " \u00d7 " + b + " = " + (a * b);
  }

  function chartCellAction(mode, a, b) {
    var readout = chartReadout(a, b);
    var load = mode === "practice" ? { a: a, b: b, key: key(a, b) } : null;
    return { readout: readout, loadQuestion: load };
  }

  function chartHeaderAction(axis, n) {
    n = n | 0;
    if (axis !== "row" && axis !== "col") return null;
    if (n < 1 || n > TABLES) return null;
    return {
      axis: axis,
      n: n,
      label: axis === "row" ? (n + " times table") : ("\u00d7 " + n + " column")
    };
  }

  function relLum(hex) {
    function ch(c) {
      c = c / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  }

  function contrast(a, b) {
    var L1 = relLum(a), L2 = relLum(b);
    var hi = Math.max(L1, L2), lo = Math.min(L1, L2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = s / 100;
    l = l / 100;
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var hp = h / 60;
    var x = c * (1 - Math.abs(hp % 2 - 1));
    var r = 0, g = 0, b = 0;
    if (hp < 1) { r = c; g = x; }
    else if (hp < 2) { r = x; g = c; }
    else if (hp < 3) { g = c; b = x; }
    else if (hp < 4) { g = x; b = c; }
    else if (hp < 5) { r = x; b = c; }
    else { r = c; b = x; }
    var m = l - c / 2;
    function hex(v) {
      var n = Math.round((v + m) * 255);
      if (n < 0) n = 0;
      if (n > 255) n = 255;
      var s16 = n.toString(16);
      return (s16.length < 2 ? "0" : "") + s16;
    }
    return "#" + hex(r) + hex(g) + hex(b);
  }

  /* Teal for 1, through green and yellow-olive, to orange and red at 144.
     Lightness is pulled down until white text clears WCAG AA (4.5:1). */
  var COLOR_STOPS = [
    { t: 0, h: 174, s: 62, l: 28 },
    { t: 0.22, h: 152, s: 54, l: 28 },
    { t: 0.46, h: 78, s: 48, l: 28 },
    { t: 0.68, h: 42, s: 72, l: 30 },
    { t: 1, h: 6, s: 68, l: 32 }
  ];

  function mixStops(t) {
    var i;
    if (t <= 0) return COLOR_STOPS[0];
    if (t >= 1) return COLOR_STOPS[COLOR_STOPS.length - 1];
    for (i = 1; i < COLOR_STOPS.length; i++) {
      if (t <= COLOR_STOPS[i].t) {
        var a = COLOR_STOPS[i - 1], b = COLOR_STOPS[i];
        var u = (t - a.t) / (b.t - a.t);
        return {
          h: a.h + (b.h - a.h) * u,
          s: a.s + (b.s - a.s) * u,
          l: a.l + (b.l - a.l) * u
        };
      }
    }
    return COLOR_STOPS[COLOR_STOPS.length - 1];
  }

  function productColor(n) {
    n = Math.max(1, Math.min(TOTAL, n | 0));
    var t = (n - 1) / (TOTAL - 1);
    var hsl = mixStops(t);
    var l = hsl.l;
    var hex = hslToHex(hsl.h, hsl.s, l);
    while (contrast(hex, "#ffffff") < 4.5 && l > 10) {
      l -= 1;
      hex = hslToHex(hsl.h, hsl.s, l);
    }
    return { hex: hex, text: "#ffffff", h: hsl.h, s: hsl.s, l: l };
  }

  function inkOn(bg) {
    if (contrast(bg, "#ffffff") >= 4.5) return "#ffffff";
    return "#1a1408";
  }

  return {
    TABLES: TABLES,
    FACTS: FACTS,
    TOTAL: TOTAL,
    FAST_MS: FAST_MS,
    MASTER_FAST: MASTER_FAST,
    SPEED_MS: SPEED_MS,
    CHALLENGE_PENALTY: CHALLENGE_PENALTY,
    key: key,
    clampTables: clampTables,
    emptyFact: emptyFact,
    factOf: factOf,
    weightOf: weightOf,
    pickQuestion: pickQuestion,
    scoreAnswer: scoreAnswer,
    applyResult: applyResult,
    tableState: tableState,
    masterySummary: masterySummary,
    progressCount: progressCount,
    speedRemaining: speedRemaining,
    speedEnded: speedEnded,
    bestSpeed: bestSpeed,
    heatCell: heatCell,
    pushRecent: pushRecent,
    formatMs: formatMs,
    formatClock: formatClock,
    formatScore: formatScore,
    chartReadout: chartReadout,
    chartCellAction: chartCellAction,
    chartHeaderAction: chartHeaderAction,
    contrast: contrast,
    productColor: productColor,
    inkOn: inkOn
  };
});
