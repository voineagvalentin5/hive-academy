/* Hive Academy: the "Give us your feedback" button.
   One script, loaded by every page:  <script src="/feedback.js" defer></script>

   What it does
   - Puts a "Give us your feedback" button on the page: in a strip just above the footer, or, on full-screen pages,
     as a small floating button.
   - The button opens a short form: how did it go, tell us more, and a box to add screen size and browser (off unless ticked).
   - "Open my email app" opens an email, already written, in the person's own email app. "Copy my feedback" copies the same words.

   What it does not do
   - It sends nothing. No network request, no cookies, no storage, no analytics. What a person types stays on their device
     until they press Send in their own email app.

   Where feedback goes: the public address published on codex-hive.com/contact (see CONFIG).

   Options, as data- attributes on this script's own tag:
     data-hfb="float"   a small floating button, for full-screen pages that have no footer (tour, walkthrough)
     data-hfb="none"    no automatic button; the page supplies its own (see below)
   Hive Phonics and Hive Kids Bible never show the button, even if a page
   forgets data-hfb="none". The script checks the path (/modules/phonics/,
   /modules/scripture-memory/, and the short aliases /phonics/ and /kids-bible/)
   and stays silent on those pages and their subpages, so they carry no contact
   prompt (the Nov 22 rule for kids pages).
   On any page:
     data-hfb-open      put this attribute on any button or link and it opens the form
     data-hfb-context   put this on any element, with a short sentence, to tell us where the person was
                        (the Math labs keep it up to date with the round they are in)

   Everything is drawn in a shadow root, so the page's own styles and keyboard shortcuts do not reach the form,
   and the form's styles do not reach the page. Plain ES5, no libraries. */
(function () {
  "use strict";
  var W = window, D = document;
  if (W.HiveFeedback) return; // already loaded on this page

  /* The address is the public one on codex-hive.com/contact. It is kept in two parts so it is not sitting in every page
     as one ready-made string. Change it here and nowhere else. */
  var CONFIG = {
    user: "VoineagValentin",
    host: "codex-hive.com",
    subject: "Hive Academy feedback",
    maxLink: 1900, // the longest email link we make; some email apps cut off anything longer
    maxNote: 4000  // the most the notes box will take
  };

  var KINDS = [
    ["worked", "It worked well"],
    ["confusing", "Something was confusing"],
    ["broken", "Something didn\u2019t work"],
    ["idea", "I have an idea"]
  ];

  var script = D.currentScript;
  var mode = (script && script.getAttribute("data-hfb")) || "auto";

  /* Kids pages (Hive Phonics, Hive Kids Bible): no contact prompt. */
  function kidsPage() {
    var path = "";
    try { path = (W.location && W.location.pathname) || ""; } catch (err) { path = ""; }
    path = String(path).replace(/\/index\.html$/i, "");
    if (path.length > 1 && path.charAt(path.length - 1) === "/") path = path.slice(0, -1);
    var kids = ["/modules/phonics", "/modules/scripture-memory", "/phonics", "/kids-bible"];
    var i;
    for (i = 0; i < kids.length; i++) {
      if (path === kids[i] || path.indexOf(kids[i] + "/") === 0) return true;
    }
    return false;
  }
  if (kidsPage()) {
    W.HiveFeedback = { skipped: "kids" };
    return;
  }

  function address() { return CONFIG.user + "@" + CONFIG.host; }

  /* ---------- what the message says ---------- */
  function cleanText(s) {
    // keep text that can be put in a link: no stray half-characters, no control characters
    var out = "", i, c, n;
    s = String(s == null ? "" : s).replace(/\r\n?/g, "\n");
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF) {
        n = s.charCodeAt(i + 1);
        if (n >= 0xDC00 && n <= 0xDFFF) { out += s.charAt(i) + s.charAt(i + 1); i++; }
      } else if (c >= 0xDC00 && c <= 0xDFFF) {
        // a half-character on its own: drop it
      } else if (c === 10 || c === 9 || (c >= 32 && c !== 127)) {
        out += s.charAt(i);
      }
    }
    return out;
  }
  function trimTail(s) { return cleanText(s).replace(/\s+$/, ""); }

  function pageName() {
    var path = W.location.pathname;
    if (path === "/" || path === "/index.html") return "Home page";
    var t = (D.title || "").replace(/\s+/g, " ").trim();
    t = t.replace(/\s*[\u00b7|\u2013\u2014-]\s*Hive Academy.*$/i, ""); // a title like "Ratios (dot) Hive Academy" becomes "Ratios"
    t = t.replace(/^Hive Academy\s*[\u00b7|\u2013\u2014-]\s*/i, "");   // "Hive Academy (dash) The Discovery Hub" becomes "The Discovery Hub"
    return (t || path).slice(0, 90);
  }
  function pageLink() {
    var l = W.location;
    var base = (l.origin && l.origin !== "null") ? l.origin : (l.protocol + "//" + l.host);
    return base + l.pathname + l.hash;
  }
  function whereText() {
    var e = D.querySelector("[data-hfb-context]");
    var v = e ? e.getAttribute("data-hfb-context") : "";
    return v ? v.replace(/\s+/g, " ").trim().slice(0, 160) : "";
  }
  function deviceText() {
    var n = W.navigator || {}, s = W.screen || {}, bits = [];
    bits.push((W.innerWidth || 0) + " x " + (W.innerHeight || 0) + " window");
    if (s.width) bits.push(s.width + " x " + s.height + " screen");
    bits.push("pixel ratio " + (W.devicePixelRatio || 1));
    if (n.language) bits.push(n.language);
    bits.push(n.maxTouchPoints > 0 ? "touch screen" : "no touch screen");
    return bits.join(", ") + "\nBrowser: " + (n.userAgent || "unknown");
  }
  function compose(kindLabel, note, withDevice) {
    var lines = [];
    if (kindLabel) lines.push("How did it go? " + kindLabel);
    if (note) {
      if (lines.length) lines.push("");
      lines.push(note);
    } else if (kindLabel) {
      lines.push("", "(I did not write a note.)");
    }
    lines.push("", "---", "Page: " + pageName(), "Link: " + pageLink());
    var where = whereText();
    if (where) lines.push("Where I was: " + where);
    if (withDevice) lines.push("Device: " + deviceText());
    return lines.join("\n");
  }
  function subjectLine() { return CONFIG.subject + ": " + pageName(); }
  function mailtoFor(body, subject) {
    var sub = cleanText(subject).replace(/\s*\n\s*/g, " ");
    var text = cleanText(body).replace(/\n/g, "\r\n"); // an email link wants CRLF line breaks
    return "mailto:" + address() + "?subject=" + encodeURIComponent(sub) + "&body=" + encodeURIComponent(text);
  }
  function fitBody(kindLabel, note, withDevice, subject) {
    // the whole message if it fits in an email link; otherwise as much of the note as will fit
    var body = compose(kindLabel, note, withDevice);
    if (mailtoFor(body, subject).length <= CONFIG.maxLink) return { body: body, cut: false };
    var lo = 0, hi = note.length, mid, b, best = compose(kindLabel, "\u2026", withDevice);
    while (lo <= hi) {
      mid = (lo + hi) >> 1;
      b = compose(kindLabel, trimTail(note.slice(0, mid)) + "\u2026", withDevice);
      if (mailtoFor(b, subject).length <= CONFIG.maxLink) { best = b; lo = mid + 1; } else { hi = mid - 1; }
    }
    return { body: best, cut: true };
  }

  /* ---------- the look ---------- */
  var HEAD = '"Montserrat",system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
  var BODY = 'system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
  var CSS = [
    ':host{all:initial;display:block;color:#ece8e1;font:400 16px/1.5 ' + BODY + ';-webkit-text-size-adjust:100%;text-size-adjust:100%}',
    '*,*::before,*::after{box-sizing:border-box}',
    '[hidden]{display:none!important}',
    'p{margin:0}',
    /* the button */
    '.fb{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:46px;margin:0;padding:10px 22px;border:1.5px solid #c99a4b;border-radius:999px;background:rgba(201,154,75,.12);color:#ffd36b;font:650 15px/1.2 ' + HEAD + ';text-align:center;cursor:pointer;-webkit-appearance:none;appearance:none}',
    '.fb:hover{background:rgba(201,154,75,.24);border-color:#e0b56a;color:#fff0bd}',
    '.fb svg{width:18px;height:18px;flex:none}',
    '.fb--float{min-height:44px;padding:8px 16px;background:rgba(17,18,22,.93);box-shadow:0 8px 26px rgba(0,0,0,.5);font-size:14px}',
    /* the strip above the footer */
    '.strip{border-top:1px solid rgba(201,154,75,.22)}',
    '.strip__in{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px 28px;max-width:1180px;margin:0 auto;padding:22px 24px}',
    '.strip__in[data-aligned]{max-width:none;margin:0}',
    '.strip__text{max-width:62ch;color:#d6d1c8;font-size:16px;line-height:1.5}',
    '.strip__text strong{color:#ece8e1;font-weight:650}',
    '@media (max-width:560px){.strip__in{flex-direction:column;align-items:stretch;padding-top:20px;padding-bottom:20px}.strip .fb{width:100%}}',
    /* the form */
    'dialog{color-scheme:dark;margin:auto;padding:0;width:min(580px,calc(100vw - 24px));max-width:none;max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;border:1px solid rgba(201,154,75,.5);border-radius:18px;background:#16171c;color:#ece8e1;box-shadow:0 24px 80px rgba(0,0,0,.65)}',
    'dialog::backdrop{background:rgba(6,7,10,.76)}',
    '.dhead{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 12px 12px 22px;background:#16171c;border-bottom:1px solid rgba(201,154,75,.25)}',
    '.dhead h2{margin:0;color:#ece8e1;font:700 20px/1.25 ' + HEAD + '}',
    '.x{flex:none;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;margin:0;padding:0;border:1px solid rgba(236,232,225,.4);border-radius:50%;background:transparent;color:#ece8e1;cursor:pointer}',
    '.x:hover{border-color:#e0b56a;color:#ffd36b}',
    '.x svg{width:18px;height:18px}',
    '.dbody{padding:14px 22px 20px}',
    '.lead{margin:0 0 16px;color:#d6d1c8}',
    'fieldset{min-width:0;margin:0 0 16px;padding:0;border:0}',
    'legend{padding:0;margin:0 0 8px;color:#ece8e1;font:650 16px/1.3 ' + HEAD + '}',
    '.kinds{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '@media (max-width:480px){.kinds{grid-template-columns:1fr}}',
    '.kind{display:flex;align-items:center;gap:12px;min-height:48px;padding:8px 14px;border:1px solid rgba(236,232,225,.32);border-radius:12px;background:#1b1c22;color:#ece8e1;font-size:16px;line-height:1.3;cursor:pointer}',
    '.kind:hover{border-color:#e0b56a}',
    '.kind:has(input:checked){border-color:#e0b56a;background:rgba(201,154,75,.18)}',
    'input[type=radio],input[type=checkbox]{flex:none;width:22px;height:22px;margin:0;accent-color:#e0b56a;cursor:pointer}',
    '.field{margin:0 0 14px}',
    '.field label{display:block;margin:0 0 4px;color:#ece8e1;font:650 16px/1.3 ' + HEAD + '}',
    '.opt{color:#b3aea6;font-weight:500}',
    '.hint{margin:0 0 8px;color:#b3aea6;font-size:15px;line-height:1.45}',
    'textarea{display:block;width:100%;min-height:104px;margin:0;padding:12px 14px;border:1px solid rgba(201,154,75,.55);border-radius:10px;background:#0f1014;color:#ece8e1;font:400 16px/1.5 ' + BODY + ';resize:vertical}',
    '.check{display:flex;align-items:flex-start;gap:12px;min-height:44px;margin:0 0 10px;padding:8px 0;color:#d6d1c8;font-size:16px;line-height:1.4;cursor:pointer}',
    '.check input{margin-top:1px}',
    '.auto{margin:0 0 12px;color:#b3aea6;font-size:15px;line-height:1.45}',
    '.auto strong{color:#d6d1c8;font-weight:600}',
    'details{margin:0 0 16px;border:1px solid rgba(236,232,225,.24);border-radius:12px;background:#121318}',
    'summary{display:flex;align-items:center;min-height:44px;padding:6px 14px;color:#e0b56a;font:600 15px/1.3 ' + HEAD + ';cursor:pointer}',
    '.peek{padding:0 14px 14px}',
    '.peek p{margin:0 0 6px;color:#b3aea6;font-size:15px;overflow-wrap:anywhere}',
    '.peek b{color:#d6d1c8;font-weight:600}',
    '.peek textarea{min-height:170px;background:#0b0c10;color:#d6d1c8;font:14px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}',
    '.actions{display:flex;flex-wrap:wrap;gap:10px}',
    '.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;margin:0;padding:10px 20px;border:1.5px solid #c99a4b;border-radius:12px;background:transparent;color:#ece8e1;font:650 15px/1.2 ' + HEAD + ';text-align:center;text-decoration:none;cursor:pointer;-webkit-appearance:none;appearance:none}',
    '.btn:hover{border-color:#ffd36b;color:#ffd36b}',
    '.btn--gold{border-color:transparent;background:linear-gradient(180deg,#e2b768,#c99a4b);color:#16130d}',
    '.btn--gold:hover{color:#16130d;filter:brightness(1.08)}',
    '@media (max-width:520px){.actions .btn{flex:1 1 100%}}',
    '.status{margin:12px 0 0;color:#7ee2a8;font-size:15px;line-height:1.45}',
    '.status[data-bad]{color:#ffb4a0}',
    '.long{margin:10px 0 0;color:#ffd36b;font-size:15px;line-height:1.45}',
    '.status:empty,.long:empty{margin:0}',
    '.fine{margin:12px 0 0;padding-top:12px;border-top:1px solid rgba(236,232,225,.14);color:#b3aea6;font-size:14px;line-height:1.5}',
    '.fine b{color:#d6d1c8;font-weight:600;overflow-wrap:anywhere}',
    /* the same focus ring everywhere, because the page's own styles cannot reach in here */
    '.fb:focus-visible,.x:focus-visible,.btn:focus-visible,input:focus-visible,textarea:focus-visible,summary:focus-visible{outline:3px solid #ffd36b;outline-offset:3px}',
    '@media (forced-colors:active){.fb,.btn,.x,.kind,textarea,dialog,details{border-color:ButtonText}}',
    '@media print{:host{display:none!important}}'
  ].join("\n");

  var ICON_CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5h16v10.5h-8l-5 4v-4H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  var BUTTON = '<button type="button" class="fb" data-fb-button aria-haspopup="dialog">' + ICON_CHAT + '<span>Give us your feedback</span></button>';

  /* ---------- the host: one element, one shadow root ---------- */
  if (!D.createElement("div").attachShadow) return; // a very old browser: leave the page as it is
  var host = D.createElement("div");
  host.id = "hive-feedback";
  var root = host.attachShadow({ mode: "open" });
  var style = D.createElement("style");
  style.textContent = CSS;
  root.appendChild(style);

  var dlg = null, lastOpener = null, els = {};

  function addHTML(html) { // a shadow root has no insertAdjacentHTML, so go through a template
    var t = D.createElement("template");
    t.innerHTML = html;
    var first = t.content.firstElementChild;
    root.appendChild(t.content);
    return first;
  }

  function place() {
    var foot;
    if (mode === "float") {
      host.style.cssText = "position:fixed;top:12px;right:12px;right:calc(12px + env(safe-area-inset-right,0px));z-index:60;display:block";
      addHTML(BUTTON.replace('class="fb"', 'class="fb fb--float"'));
      D.body.appendChild(host);
      floatTop();
      W.addEventListener("resize", floatTop);
    } else if (mode === "none") {
      D.body.appendChild(host);
    } else {
      addHTML(
        '<section class="strip" aria-label="Feedback"><div class="strip__in">' +
        '<p class="strip__text"><strong>Was something confusing, broken or great?</strong> Tell us. It helps us make Hive Academy better.</p>' +
        BUTTON + '</div></section>');
      foot = findFooter();
      if (foot && foot.parentNode) {
        foot.parentNode.insertBefore(host, foot);
        alignTo(foot);
        W.addEventListener("resize", function () { alignTo(foot); });
        W.addEventListener("load", function () { alignTo(foot); });
      } else {
        D.body.appendChild(host);
      }
    }
    var b = root.querySelector("[data-fb-button]");
    if (b) b.addEventListener("click", function () { openForm(b); });
  }
  function findFooter() {
    var f = D.querySelector("footer.foot") || D.querySelector(".foot"), all, i;
    if (f) return f;
    all = D.querySelectorAll("body footer");
    for (i = all.length - 1; i >= 0; i--) if (!all[i].closest("dialog, article, aside")) return all[i];
    return null;
  }
  function alignTo(foot) {
    // line the strip up with the page's own footer, wherever this page puts its edges
    var strip = root.querySelector(".strip__in");
    var inner = foot.querySelector(".wrap, .foot__inner, .foot__in") || foot;
    if (!strip || !inner) return;
    var r = inner.getBoundingClientRect(), cs = W.getComputedStyle(inner), h = host.getBoundingClientRect();
    // where the footer's words start and end, measured from the edges of our own box (which may itself be inset by the page)
    var left = r.left + (parseFloat(cs.paddingLeft) || 0) - h.left;
    var right = h.right - (r.right - (parseFloat(cs.paddingRight) || 0));
    if (!(r.width > 0 && left >= 0 && right >= 0 && left < 600 && right < 600)) return;
    strip.setAttribute("data-aligned", "");
    strip.style.paddingLeft = Math.round(left) + "px";
    strip.style.paddingRight = Math.round(right) + "px";
  }
  function floatTop() {
    // sit just under the breadcrumb bar when the page has one
    var bc = D.querySelector(".bc");
    var top = 12, r;
    if (bc) { r = bc.getBoundingClientRect(); if (r.bottom > 0 && r.bottom < 220) top = Math.round(r.bottom) + 12; }
    host.style.top = top + "px";
  }

  /* ---------- the form ---------- */
  function build() {
    var kinds = "", i;
    for (i = 0; i < KINDS.length; i++) {
      kinds += '<label class="kind"><input type="radio" name="kind" value="' + KINDS[i][0] + '"><span>' + KINDS[i][1] + '</span></label>';
    }
    dlg = addHTML(
      '<dialog aria-labelledby="t">' +
        '<div class="dhead"><h2 id="t">Give us your feedback</h2>' +
          '<button type="button" class="x" id="close" aria-label="Close">' + ICON_X + '</button></div>' +
        '<div class="dbody">' +
          '<p class="lead">Tell us what worked, what was confusing, or what you would like to see next. It helps us make Hive Academy better.</p>' +
          '<fieldset><legend>How did it go?</legend><div class="kinds">' + kinds + '</div></fieldset>' +
          '<div class="field"><label for="note">Tell us more <span class="opt">(optional)</span></label>' +
            '<p class="hint" id="hint">What were you trying to do, and what happened? If you are a teacher or a parent, tell us that too.</p>' +
            '<textarea id="note" rows="5" maxlength="' + CONFIG.maxNote + '" autocomplete="off" aria-describedby="hint"></textarea></div>' +
          '<label class="check"><input type="checkbox" id="dev"><span>Add my screen size and browser, to help us fix problems</span></label>' +
          '<p class="auto">We also add where you are: <strong id="where"></strong></p>' +
          '<details id="peek"><summary>See exactly what the email will say</summary><div class="peek">' +
            '<p>To: <b id="to"></b></p><p>Subject: <b id="subj"></b></p>' +
            '<textarea id="prev" rows="9" readonly aria-label="The message, as it will appear in your email"></textarea></div></details>' +
          '<div class="actions"><a class="btn btn--gold" id="mail" href="#">Open my email app</a>' +
            '<button type="button" class="btn" id="copy">Copy my feedback</button></div>' +
          '<p class="long" id="long" role="status"></p>' +
          '<p class="status" id="status" role="status"></p>' +
          '<p class="fine">Nothing you type here is sent by this page. \u201cOpen my email app\u201d starts an email in your own email app, and you press Send there. ' +
            'If it does not open, copy your feedback and email it to <b id="addr"></b>. Younger learners: please ask a grown-up to help you send this.</p>' +
        '</div>' +
      '</dialog>');
    var ids = ["close", "note", "dev", "where", "peek", "to", "subj", "prev", "mail", "copy", "long", "status", "addr"], k;
    for (k = 0; k < ids.length; k++) els[ids[k]] = root.getElementById ? root.getElementById(ids[k]) : root.querySelector("#" + ids[k]);
    els.addr.textContent = address();
    els.to.textContent = address();

    els.note.addEventListener("input", refresh);
    els.dev.addEventListener("change", refresh);
    root.querySelector(".kinds").addEventListener("change", refresh);
    els.close.addEventListener("click", closeForm);
    els.mail.addEventListener("click", onMail);
    els.copy.addEventListener("click", onCopy);

    // the page's own shortcuts (walking keys, Escape, number keys) must not fire while someone is typing here
    ["keydown", "keyup", "keypress"].forEach(function (t) {
      dlg.addEventListener(t, function (e) {
        e.stopPropagation();
        if (t === "keydown" && e.key === "Escape") swallowEscapeKeyUp();
      });
    });
    // a click on the dimmed area closes it, but not the end of a text selection that was dragged out of the box
    var downOnBackdrop = false;
    dlg.addEventListener("pointerdown", function (e) { downOnBackdrop = e.target === dlg; });
    dlg.addEventListener("click", function (e) { if (e.target === dlg && downOnBackdrop) closeForm(); downOnBackdrop = false; });
    dlg.addEventListener("close", function () {
      var o = lastOpener;
      if (o && typeof o.focus === "function") { try { o.focus(); } catch (e) {} }
    });
  }

  function swallowEscapeKeyUp() {
    // the Escape that closes the form is released after the form has gone, so the page would hear it: catch that one key-up
    function once(e) {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      W.removeEventListener("keyup", once, true);
    }
    W.addEventListener("keyup", once, true);
    W.setTimeout(function () { W.removeEventListener("keyup", once, true); }, 1500);
  }

  function chosenKind() {
    var r = root.querySelector('input[name="kind"]:checked');
    if (!r) return null;
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i][0] === r.value) return KINDS[i];
    return null;
  }
  function noteText() { return cleanText(els.note.value).trim(); }
  function hasContent() { return !!(chosenKind() || noteText()); }

  var lastCut = false;
  function refresh() {
    var k = chosenKind(), note = noteText(), dev = els.dev.checked;
    var subject = subjectLine();
    var full = compose(k ? k[1] : "", note, dev);
    var fit = fitBody(k ? k[1] : "", note, dev, subject);
    var where = whereText();
    lastCut = fit.cut;
    els.prev.value = full;
    els.subj.textContent = subject;
    els.where.textContent = pageName() + (where ? " (" + where + ")" : "");
    els.mail.setAttribute("href", mailtoFor(fit.body, subject));
    els["long"].textContent = fit.cut
      ? "Your note is long, so the email will hold only the first part of it. Press \u201cCopy my feedback\u201d to keep all of it."
      : "";
  }
  function say(msg, bad) {
    els.status.textContent = msg;
    if (bad) els.status.setAttribute("data-bad", ""); else els.status.removeAttribute("data-bad");
  }
  function focusFirst() {
    var r = root.querySelector('input[name="kind"]:checked') || root.querySelector('input[name="kind"]');
    if (r) r.focus();
  }
  var NEED = "Choose one of the options above, or write a few words, then try again.";

  function onMail(e) {
    refresh();
    if (!hasContent()) { e.preventDefault(); say(NEED, true); focusFirst(); return; }
    say("Your email app should open with your message ready. Press Send there. If nothing opens, use \u201cCopy my feedback\u201d." + (lastCut ? " The email holds only the first part of your note." : ""));
  }
  function legacyCopy() {
    els.peek.open = true;
    els.prev.focus();
    els.prev.select();
    try { return D.execCommand("copy"); } catch (e) { return false; }
  }
  function onCopy() {
    refresh();
    if (!hasContent()) { say(NEED, true); focusFirst(); return; }
    var text = els.prev.value, nav = W.navigator;
    function done(ok) {
      if (ok) { say("Copied. Paste it into an email to " + address() + "."); return; }
      els.peek.open = true;
      els.prev.focus();
      els.prev.select();
      say("Your browser would not copy it for you. The message is selected: press Ctrl+C (Command+C on a Mac), then paste it into an email to " + address() + ".", true);
    }
    if (nav && nav.clipboard && nav.clipboard.writeText && W.isSecureContext) {
      nav.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy()); });
    } else {
      done(legacyCopy());
    }
  }

  function openForm(opener) {
    lastOpener = opener || null;
    if (!dlg) build();
    if (typeof dlg.showModal !== "function") { // no built-in dialog in this browser: just start a plain email
      W.location.href = mailtoFor(compose("", "", false), subjectLine());
      return;
    }
    refresh();
    say("");
    if (!dlg.open) dlg.showModal();
    focusFirst();
  }
  function closeForm() { if (dlg && dlg.open) dlg.close(); }

  /* ---------- start ---------- */
  function start() {
    place();
    D.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-hfb-open]") : null;
      if (!t) return;
      e.preventDefault();
      openForm(t);
    });
  }
  W.HiveFeedback = { open: openForm, close: closeForm, address: address, version: 1 };
  if (D.body) start(); else D.addEventListener("DOMContentLoaded", start);
})();
