/* Multiplication Trainer. Progress stays in localStorage. No network. */
(function () {
  "use strict";
  var E = window.HiveTimes;
  var KEY = "hiveAcademy.timesTables.v1";
  var REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  var RING = 2 * Math.PI * 52;

  var state = load();
  var current = null;
  var shownAt = 0;
  var hinted = false;
  var phase = "ask";
  var view = "practice";
  var speed = { running: false, startedAt: null, round: 0, tick: 0, advance: 0 };
  var chart = { hover: null, lock: null, selected: null };
  var resetArmed = false;
  var glowTimer = 0;

  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { s = null; }
    if (!s || typeof s !== "object") s = {};
    var tables = E.clampTables(s.tables);
    if (!tables.length) {
      var n;
      tables = [];
      for (n = 1; n <= 12; n++) tables.push(n);
    }
    var mode = s.mode === "challenge" || s.mode === "speed" ? s.mode : "practice";
    var facts = {};
    if (s.facts && typeof s.facts === "object") {
      Object.keys(s.facts).forEach(function (k) {
        var parts = String(k).split("x");
        var a = +parts[0], b = +parts[1];
        if (a >= 1 && a <= 12 && b >= 1 && b <= 12) facts[E.key(a, b)] = E.factOf(s.facts, a, b);
      });
    }
    var recent = [];
    if (Array.isArray(s.recent)) {
      s.recent.forEach(function (r) {
        if (!r || typeof r !== "object") return;
        var a = r.a | 0, b = r.b | 0;
        if (a < 1 || a > 12 || b < 1 || b > 12) return;
        recent.push({ a: a, b: b, given: r.given | 0, ok: !!r.ok, ms: Math.max(0, Number(r.ms) || 0) });
      });
    }
    return {
      tables: tables,
      mode: mode,
      score: Math.max(0, s.score | 0),
      streak: Math.max(0, s.streak | 0),
      bestSpeed: Math.max(0, s.bestSpeed | 0),
      facts: facts,
      recent: recent.slice(0, 5)
    };
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        tables: state.tables,
        mode: state.mode,
        score: state.score,
        streak: state.streak,
        bestSpeed: state.bestSpeed,
        facts: state.facts,
        recent: state.recent
      }));
    } catch (e) { /* storage off: the round still plays */ }
  }

  function $(id) { return document.getElementById(id); }

  function announce(t) {
    var say = $("say");
    say.textContent = "";
    setTimeout(function () { say.textContent = t; }, 30);
  }

  function disarm() {
    if (!resetArmed) return;
    resetArmed = false;
    $("reset").textContent = "Reset progress";
  }

  function stopSpeed(record) {
    if (speed.tick) clearInterval(speed.tick);
    speed.tick = 0;
    if (speed.advance) clearTimeout(speed.advance);
    speed.advance = 0;
    if (record && speed.running) state.bestSpeed = E.bestSpeed(state.bestSpeed, speed.round, true);
    speed.running = false;
    speed.startedAt = null;
  }

  function startSpeed() {
    stopSpeed(false);
    if (!state.tables.length) {
      phase = "empty";
      current = null;
      paint();
      announce("Choose at least one times table.");
      return;
    }
    speed.running = true;
    speed.startedAt = Date.now();
    speed.round = 0;
    speed.tick = setInterval(onTick, 200);
    newQuestion();
    announce("Speed round. Sixty seconds. Go.");
  }

  function onTick() {
    if (!speed.running) return;
    var left = E.speedRemaining(speed.startedAt, Date.now());
    paintTimer();
    if (left === 0) endSpeed();
  }

  function endSpeed() {
    var round = speed.round;
    stopSpeed(true);
    phase = "timeup";
    save();
    paint();
    announce("Time is up. This round, " + E.formatScore(round) + ". Best, " + E.formatScore(state.bestSpeed) + ".");
  }

  function newQuestion(fixed) {
    if (speed.advance) { clearTimeout(speed.advance); speed.advance = 0; }
    if (!state.tables.length) {
      current = null;
      phase = "empty";
      paint();
      return;
    }
    if (state.mode === "speed" && !speed.running) {
      phase = "timeup";
      paint();
      return;
    }
    hinted = false;
    if (fixed) current = { a: fixed.a, b: fixed.b, key: fixed.key, fromChart: true };
    else current = E.pickQuestion({
      tables: state.tables,
      facts: state.facts,
      mode: state.mode,
      lastKey: current ? current.key : ""
    });
    shownAt = performance.now();
    phase = "ask";
    var input = $("ans");
    input.value = "";
    paint();
    if (!coarse) input.focus({ preventScroll: true }); // never jump the page past the lesson title
  }

  function submit() {
    if (phase === "feedback") { newQuestion(); return; }
    if (phase === "timeup" && state.mode === "speed") { startSpeed(); return; }
    if (phase !== "ask" || !current) return;
    if (state.mode === "speed" && speed.running && E.speedEnded(speed.startedAt, Date.now())) {
      endSpeed();
      return;
    }
    var raw = $("ans").value.replace(/\D/g, "");
    if (!raw) { announce("Type an answer first."); return; }
    var given = +raw;
    var ms = Math.round(Math.max(0, performance.now() - shownAt));
    var correct = given === current.a * current.b;
    var scored = E.scoreAnswer({
      correct: correct,
      ms: ms,
      streak: state.streak,
      score: state.score,
      mode: state.mode,
      hinted: hinted
    });
    state.score = scored.score;
    state.streak = scored.streak;
    state.facts = E.applyResult(state.facts, current, { correct: correct, fast: scored.fast, ms: ms });
    state.recent = E.pushRecent(state.recent, {
      a: current.a, b: current.b, given: given, ok: correct, ms: ms
    }, 5);
    if (state.mode === "speed" && speed.running) speed.round += Math.max(0, scored.delta);
    var product = current.a * current.b;
    current.ok = correct;
    current.note = correct
      ? ("Yes. " + current.a + " \u00d7 " + current.b + " = " + product + ".")
      : ("The answer is " + product + ". You answered " + given + ".");
    save();
    phase = "feedback";
    paint();
    var msg = correct
      ? ("Yes. " + current.a + " times " + current.b + " is " + product + ".")
      : ("The answer is " + product + ". You answered " + given + ".");
    announce(msg);
    if (correct) buzz();
    if (state.mode === "speed" && speed.running) {
      speed.advance = setTimeout(function () {
        speed.advance = 0;
        if (phase === "feedback" && speed.running) newQuestion();
      }, 800);
    }
  }

  function buzz() {
    var play = $("play");
    var bee = $("bee");
    play.classList.remove("glow");
    bee.classList.remove("buzz");
    void play.offsetWidth;
    play.classList.add("glow");
    bee.classList.add("buzz");
    if (glowTimer) clearTimeout(glowTimer);
    glowTimer = setTimeout(function () {
      play.classList.remove("glow");
      bee.classList.remove("buzz");
    }, 700);
  }

  function pushDigit(d) {
    if (phase !== "ask") return;
    var input = $("ans");
    if (input.value.length >= 3) return;
    input.value += d;
  }

  function backspace() {
    if (phase !== "ask") return;
    var input = $("ans");
    input.value = input.value.slice(0, -1);
  }

  function hint() {
    if (state.mode !== "practice" || phase !== "ask" || !current || hinted) return;
    hinted = true;
    $("fb").textContent = current.b + " groups of " + current.a + ".";
    announce(current.b + " groups of " + current.a + ".");
  }

  function setMode(mode) {
    disarm();
    if (mode === "speed") {
      if (speed.running) return;
      state.mode = "speed";
      save();
      startSpeed();
      return;
    }
    if (speed.running) stopSpeed(true);
    state.mode = mode;
    save();
    newQuestion();
  }

  function setView(name) {
    view = name;
    paintViews();
  }

  function toggleTable(n) {
    disarm();
    var i = state.tables.indexOf(n);
    if (i >= 0) state.tables.splice(i, 1);
    else state.tables.push(n);
    state.tables = E.clampTables(state.tables);
    save();
    paintTiles();
    paintLearn();
    if (!state.tables.length) {
      if (speed.running) stopSpeed(true);
      current = null;
      phase = "empty";
      paint();
      announce("Choose at least one times table.");
      return;
    }
    if (phase === "empty") {
      if (state.mode === "speed") startSpeed();
      else newQuestion();
      return;
    }
    if (current && state.tables.indexOf(current.a) < 0 && phase === "ask") newQuestion();
  }

  function resetProgress() {
    if (!resetArmed) {
      resetArmed = true;
      $("reset").textContent = "Erase saved progress?";
      announce("Press reset again to erase progress saved on this device.");
      return;
    }
    resetArmed = false;
    state.score = 0;
    state.streak = 0;
    state.bestSpeed = 0;
    state.facts = {};
    state.recent = [];
    speed.round = 0;
    save();
    $("reset").textContent = "Reset progress";
    paint();
    announce("Progress on this device has been erased.");
  }

  function paintViews() {
    $("view-learn").hidden = view !== "learn";
    $("view-practice").hidden = view !== "practice";
    $("view-master").hidden = view !== "master";
    ["learn", "practice", "master"].forEach(function (name) {
      var btn = $("tab-" + name);
      if (name === view) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
  }

  function paintTiles() {
    var buttons = $("tiles").querySelectorAll("button");
    buttons.forEach(function (btn) {
      var on = state.tables.indexOf(+btn.dataset.table) >= 0;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function paintModes() {
    document.querySelectorAll(".mode").forEach(function (btn) {
      btn.setAttribute("aria-checked", btn.dataset.mode === state.mode ? "true" : "false");
    });
    $("hint").hidden = state.mode !== "practice";
  }

  function paintTimer() {
    var el = $("timer");
    if (state.mode !== "speed") { el.hidden = true; return; }
    el.hidden = false;
    var left = speed.running ? E.speedRemaining(speed.startedAt, Date.now()) : 0;
    $("clock").textContent = E.formatClock(left);
    $("round").textContent = "Round " + E.formatScore(speed.round);
  }

  function paintQuestion() {
    var tag = $("qtag");
    var a = $("eq-a");
    var b = $("eq-b");
    var mark = $("qmark");
    var tail = $("eq-tail");
    var fb = $("fb");
    var input = $("ans");
    var neu = $("newq");
    mark.classList.remove("good", "show");
    if (!current || phase === "empty") {
      tag.textContent = "Choose a table";
      a.textContent = "–";
      b.textContent = "–";
      mark.textContent = "?";
      tail.textContent = "";
      fb.textContent = "Choose at least one times table.";
      input.readOnly = true;
      neu.textContent = "New question";
      return;
    }
    a.textContent = String(current.a);
    b.textContent = String(current.b);
    if (state.mode === "speed") tag.textContent = "Speed round";
    else if (current.fromChart) tag.textContent = "From the chart";
    else tag.textContent = "Random question";
    if (phase === "ask") {
      mark.textContent = "?";
      tail.textContent = " what?";
      if (!hinted) fb.textContent = "";
      input.readOnly = false;
      neu.textContent = "New question";
    } else if (phase === "feedback") {
      mark.textContent = String(current.a * current.b);
      mark.classList.add(current.ok ? "good" : "show");
      tail.textContent = "";
      input.readOnly = true;
      neu.textContent = "New question";
      fb.textContent = current.note || ("The answer is " + (current.a * current.b) + ".");
    } else if (phase === "timeup") {
      mark.textContent = "?";
      tail.textContent = "";
      fb.textContent = "Time is up. This round: " + E.formatScore(speed.round) + ". Best: " + E.formatScore(state.bestSpeed) + ".";
      input.readOnly = true;
      neu.textContent = "Try again";
    }
  }

  function paintStats() {
    var prog = E.progressCount(state.facts);
    var sum = E.masterySummary(state.facts);
    $("score").textContent = E.formatScore(state.score);
    $("streak").textContent = String(state.streak);
    $("flame").classList.toggle("on", state.streak > 0);
    $("prog").textContent = prog.done + " / " + prog.total;
    $("pct").textContent = prog.pct + "%";
    $("bar-fill").style.width = prog.pct + "%";
    $("bar").setAttribute("aria-valuenow", String(prog.done));
    $("bar").setAttribute("aria-valuemax", String(prog.total));
    $("bar").setAttribute("aria-valuetext", prog.done + " of " + prog.total + " facts");
    $("ring-pct").textContent = sum.pct + "%";
    $("ring").style.strokeDasharray = String(RING);
    $("ring").style.strokeDashoffset = String(RING * (1 - sum.pct / 100));
    $("ring-label").setAttribute("aria-label", "Mastery " + sum.pct + " percent. " + sum.mastered + " of 12 tables mastered.");
    $("c-mast").textContent = sum.mastered + "/12";
    $("c-prog").textContent = String(sum.progress);
    $("c-new").textContent = String(sum.fresh);
    paintRecent();
    paintLearn();
    $("master-sum").textContent = sum.mastered + " of 12 tables mastered. " + sum.progress + " in progress. " + sum.fresh + " not started." +
      (state.bestSpeed ? " Best Speed Round: " + E.formatScore(state.bestSpeed) + "." : "");
  }

  function paintLearn() {
    var names = state.tables.length ? state.tables.join(", ") : "none yet";
    $("learn-sel").textContent = "Selected tables: " + names + ".";
  }

  function paintRecent() {
    var ol = $("recent");
    var empty = $("recent-empty");
    ol.textContent = "";
    if (!state.recent.length) { empty.hidden = false; return; }
    empty.hidden = true;
    state.recent.forEach(function (r) {
      var li = document.createElement("li");
      li.className = r.ok ? "ok" : "no";
      var mark = document.createElement("span");
      mark.className = "mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = r.ok ? "✓" : "✕";
      var eq = document.createElement("span");
      eq.textContent = r.a + " × " + r.b;
      var extra = document.createElement("span");
      extra.textContent = r.ok ? E.formatMs(r.ms) : (r.given + " · " + E.formatMs(r.ms));
      li.appendChild(mark);
      li.appendChild(eq);
      li.appendChild(extra);
      var spoken = r.a + " times " + r.b + (r.ok ? ", correct" : ", answered " + r.given) + ", " + E.formatMs(r.ms);
      li.setAttribute("aria-label", spoken);
      ol.appendChild(li);
    });
  }

  function paintChart() {
    var hover = chart.hover || chart.selected;
    var lock = chart.lock;
    var read = $("chart-read");
    if (hover) {
      read.textContent = E.chartReadout(hover.a, hover.b);
      read.classList.add("is-on");
    } else if (lock) {
      read.textContent = lock.label;
      read.classList.add("is-on");
    } else {
      read.textContent = "Hover or tap a cell.";
      read.classList.remove("is-on");
    }
    document.querySelectorAll("#mchart .head").forEach(function (el) {
      var axis = el.dataset.axis;
      var n = +el.dataset.n;
      var hot = false;
      if (hover && ((axis === "row" && n === hover.a) || (axis === "col" && n === hover.b))) hot = true;
      if (lock && lock.axis === axis && lock.n === n) hot = true;
      el.classList.toggle("hot", hot);
      if (axis) el.setAttribute("aria-current", lock && lock.axis === axis && lock.n === n ? "true" : "false"); // a header cell cannot be "pressed"; "current" is allowed on it
    });
    document.querySelectorAll("#mchart .cell").forEach(function (el) {
      var a = +el.dataset.a, b = +el.dataset.b;
      var on = !!(hover && a === hover.a && b === hover.b);
      if (lock && lock.axis === "row" && a === lock.n) on = true;
      if (lock && lock.axis === "col" && b === lock.n) on = true;
      el.classList.toggle("on", on || !!(chart.selected && a === chart.selected.a && b === chart.selected.b));
      var selected = !!(chart.selected && a === chart.selected.a && b === chart.selected.b);
      el.classList.toggle("selected", selected);
      el.classList.toggle("cross", !!(hover && (a === hover.a || b === hover.b)));
      el.setAttribute("aria-selected", String(selected));
    });
  }

  function paint() {
    paintViews();
    paintTiles();
    paintModes();
    paintTimer();
    paintQuestion();
    paintStats();
    paintChart();
  }

  function buildTiles() {
    var box = $("tiles");
    var n;
    for (n = 1; n <= 12; n++) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = String(n);
      b.dataset.table = String(n);
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", n + " times table");
      b.addEventListener("click", function () { toggleTable(+this.dataset.table); });
      box.appendChild(b);
    }
  }

  function headerButton(axis, n, label) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "head" + (axis === "row" ? " rh" : "");
    b.textContent = label;
    b.setAttribute("role", axis === "row" ? "rowheader" : "columnheader");
    if (axis) {
      b.dataset.axis = axis;
      b.dataset.n = String(n);
      b.setAttribute("aria-current", "false");
      b.setAttribute("aria-label", axis === "row" ? (n + " times table, row") : ("Times " + n + ", column"));
      b.addEventListener("click", function () {
        if (chart.lock && chart.lock.axis === axis && chart.lock.n === n) chart.lock = null;
        else chart.lock = E.chartHeaderAction(axis, n);
        chart.selected = null;
        chart.hover = null;
        paintChart();
      });
    } else {
      b.setAttribute("aria-label", "Clear highlight");
      b.addEventListener("click", function () {
        chart.lock = null;
        chart.selected = null;
        chart.hover = null;
        paintChart();
      });
    }
    return b;
  }

  function onCellOver(e) {
    var t = e.currentTarget;
    chart.hover = { a: +t.dataset.a, b: +t.dataset.b };
    paintChart();
  }

  function onCellClick(e) {
    var t = e.currentTarget;
    var a = +t.dataset.a, b = +t.dataset.b;
    var action = E.chartCellAction(state.mode, a, b);
    chart.selected = { a: a, b: b };
    chart.lock = null;
    chart.hover = { a: a, b: b };
    paintChart();
    if (!action.loadQuestion) return;
    if (state.mode === "speed" && !speed.running) return;
    setView("practice");
    newQuestion(action.loadQuestion);
    if (window.matchMedia("(max-width: 800px)").matches) {
      $("play").scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
    }
  }

  function focusCell(a, b) {
    var next = document.querySelector('#mchart .cell[data-a="' + a + '"][data-b="' + b + '"]');
    if (!next) return;
    document.querySelectorAll("#mchart .cell").forEach(function (el) { el.tabIndex = -1; });
    next.tabIndex = 0;
    next.focus();
  }

  function buildChart() {
    var grid = $("mchart");
    var row0 = document.createElement("div");
    row0.className = "mrow";
    row0.setAttribute("role", "row");
    row0.appendChild(headerButton(null, 0, "×"));
    var b;
    for (b = 1; b <= 12; b++) row0.appendChild(headerButton("col", b, String(b)));
    grid.appendChild(row0);
    var first = true;
    var a;
    for (a = 1; a <= 12; a++) {
      var row = document.createElement("div");
      row.className = "mrow";
      row.setAttribute("role", "row");
      row.appendChild(headerButton("row", a, String(a)));
      for (b = 1; b <= 12; b++) {
        var cell = document.createElement("button");
        cell.type = "button";
        cell.className = "cell";
        cell.setAttribute("role", "gridcell");
        cell.dataset.a = String(a);
        cell.dataset.b = String(b);
        cell.textContent = String(a * b);
        cell.setAttribute("aria-label", a + " times " + b + " equals " + (a * b));
        cell.tabIndex = first ? 0 : -1;
        first = false;
        var color = E.productColor(a * b);
        var saturation = Math.min(90, color.s + 10);
        function shade(light) { return "hsl(" + color.h + ", " + saturation + "%, " + light + "%)"; }
        cell.style.setProperty("--product-base", shade(Math.min(25, color.l)));
        cell.style.setProperty("--product-cross", shade(Math.min(26, color.l)));
        cell.style.setProperty("--product-border", shade(43));
        cell.style.setProperty("--product-bright", shade(74));
        cell.style.setProperty("--product-glow", "hsla(" + color.h + ", " + saturation + "%, 64%, .60)");
        cell.setAttribute("aria-selected", "false");
        cell.addEventListener("pointerover", onCellOver);
        cell.addEventListener("focus", onCellOver);
        cell.addEventListener("click", onCellClick);
        row.appendChild(cell);
      }
      grid.appendChild(row);
    }
    grid.addEventListener("keydown", function (e) {
      var t = e.target;
      if (!t.classList || !t.classList.contains("cell")) return;
      var ca = +t.dataset.a, cb = +t.dataset.b;
      if (e.key === "ArrowRight") cb = Math.min(12, cb + 1);
      else if (e.key === "ArrowLeft") cb = Math.max(1, cb - 1);
      else if (e.key === "ArrowDown") ca = Math.min(12, ca + 1);
      else if (e.key === "ArrowUp") ca = Math.max(1, ca - 1);
      else return;
      e.preventDefault();
      focusCell(ca, cb);
    });
    grid.addEventListener("pointerout", function (e) {
      if (!grid.contains(e.relatedTarget)) { chart.hover = null; paintChart(); }
    });
    grid.addEventListener("focusout", function (e) {
      if (!grid.contains(e.relatedTarget)) { chart.hover = null; paintChart(); }
    });
  }

  function heatColor(cell) {
    if (!cell.attempts) return { bg: "#2a2824", fg: "#e4dccb", text: "–" };
    var pct = Math.round(cell.accuracy * 100);
    var fast = cell.accuracy >= 0.999 && cell.avgMs != null && cell.avgMs < E.FAST_MS && cell.attempts >= 2;
    var bg = fast ? "#e2b768" : cell.accuracy >= 0.8 ? "#2d6a3e" : cell.accuracy >= 0.5 ? "#8a5a14" : "#7a3030";
    return { bg: bg, fg: E.inkOn(bg), text: String(pct) };
  }

  function renderHeat(box) {
    box.textContent = "";
    var detail = $("heat-detail");
    function show(text) { detail.textContent = text; }
    var corner = document.createElement("span");
    corner.className = "hh";
    corner.textContent = "×";
    box.appendChild(corner);
    var b;
    for (b = 1; b <= 12; b++) {
      var h = document.createElement("span");
      h.className = "hh";
      h.textContent = String(b);
      box.appendChild(h);
    }
    var first = true;
    var a;
    for (a = 1; a <= 12; a++) {
      var rh = document.createElement("span");
      rh.className = "hh";
      rh.textContent = String(a);
      box.appendChild(rh);
      for (b = 1; b <= 12; b++) {
        var info = E.heatCell(state.facts, a, b);
        var tone = heatColor(info);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cell";
        btn.textContent = tone.text;
        btn.style.background = tone.bg;
        btn.style.color = tone.fg;
        btn.tabIndex = first ? 0 : -1;
        first = false;
        btn.dataset.a = String(a);
        btn.dataset.b = String(b);
        var label = !info.attempts
          ? (a + " times " + b + ", not tried yet")
          : (a + " times " + b + ", " + Math.round(info.accuracy * 100) + "% correct, average " + E.formatMs(info.avgMs));
        btn.setAttribute("aria-label", label);
        btn.addEventListener("focus", function () { show(this.getAttribute("aria-label")); });
        btn.addEventListener("pointerover", function () { show(this.getAttribute("aria-label")); });
        box.appendChild(btn);
      }
    }
    box.onkeydown = function (e) {
      var t = e.target;
      if (!t.dataset || !t.dataset.a) return;
      var ca = +t.dataset.a, cb = +t.dataset.b;
      if (e.key === "ArrowRight") cb = Math.min(12, cb + 1);
      else if (e.key === "ArrowLeft") cb = Math.max(1, cb - 1);
      else if (e.key === "ArrowDown") ca = Math.min(12, ca + 1);
      else if (e.key === "ArrowUp") ca = Math.max(1, ca - 1);
      else return;
      e.preventDefault();
      var next = box.querySelector('button[data-a="' + ca + '"][data-b="' + cb + '"]');
      if (!next) return;
      box.querySelectorAll("button").forEach(function (el) { el.tabIndex = -1; });
      next.tabIndex = 0;
      next.focus();
    };
  }

  function openStats() {
    disarm();
    $("stats-best").textContent = state.bestSpeed
      ? ("Best Speed Round: " + E.formatScore(state.bestSpeed))
      : "No Speed Round yet.";
    renderHeat($("heat"));
    $("stats").showModal();
  }

  buildTiles();
  buildChart();
  $("answer-form").addEventListener("submit", function (e) { e.preventDefault(); submit(); });
  $("newq").addEventListener("click", function () {
    if (state.mode === "speed" && !speed.running) startSpeed();
    else newQuestion();
  });
  $("bksp").addEventListener("click", backspace);
  $("hint").addEventListener("click", hint);
  $("open-stats").addEventListener("click", openStats);
  $("reset").addEventListener("click", resetProgress);
  document.querySelectorAll(".mode").forEach(function (btn) {
    btn.addEventListener("click", function () { setMode(btn.dataset.mode); });
  });
  document.querySelectorAll(".views button").forEach(function (btn) {
    btn.addEventListener("click", function () { setView(btn.dataset.view); });
  });
  document.querySelector(".pad").addEventListener("click", function (e) {
    var btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.d === "bs") backspace();
    else pushDigit(btn.dataset.d);
  });
  $("ans").addEventListener("input", function () {
    var v = $("ans").value.replace(/\D/g, "").slice(0, 3);
    if (v !== $("ans").value) $("ans").value = v;
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { disarm(); return; }
    var dialog = $("stats");
    if (dialog.open) return;
    var tag = (e.target.tagName || "").toLowerCase();
    var typing = tag === "input" || tag === "textarea";
    if (e.key === "Enter" && !typing && !(e.target.closest && e.target.closest("button, a, #mchart"))) {
      e.preventDefault();
      submit();
    }
    if (/^[0-9]$/.test(e.key) && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.target.closest && e.target.closest("#mchart, #tiles, .modes, .views, .heat")) return;
      pushDigit(e.key);
    }
    if (e.key === "Backspace" && !typing) {
      if (e.target.closest && e.target.closest("#mchart, button")) return;
      backspace();
      e.preventDefault();
    }
  });
  document.addEventListener("click", function (e) {
    if (!resetArmed) return;
    if (e.target.id === "reset") return;
    disarm();
  });

  if (state.mode === "speed" && state.tables.length) startSpeed();
  else newQuestion();
})();
