/* Hive Academy AI & Creativity: works offline after one visit.
   Network first, so a new version shows up right away; if the network is slow (3 seconds) or gone, the copy kept on this
   device is used instead. Only same-origin GET requests are stored. Nothing from another host is ever cached or fetched.
   Change CACHE when the file list changes.
   Surround Studio's big files (its song and its splitter) are the other way round: the saved copy is used first, and it
   stays when CACHE changes. ai/surround-studio/offline.mjs fills the same store and explains it. */
var CACHE = "hive-ai-v6", KEEP = "hive-studio-keep-1", BIG = /^\/ai\/surround-studio\/(song|split\/model|split\/vendor)\//;
var CORE = ["/nav-hub.css?v=20261205nav", "/hub-cards.css", "/assets/cards/ai-story.webp", "/assets/cards/ai-teach.webp", "/assets/cards/ai-noise.webp", "/assets/badges/writing-256.webp", "/assets/badges/writing-512.webp", "/assets/badges/learning-256.webp", "/assets/badges/learning-512.webp", "/assets/badges/pictures-256.webp", "/assets/badges/pictures-512.webp",
  
  "/ai/", "/ai/ai.css", "/ai/landing.css", "/ai/landing.js", "/ai/offline.js",
  "/math/labs/lab.css", "/math/labs/lab.js",
  "/ai/story-machine/", "/ai/story-machine/engine.js", "/ai/story-machine/app.js",
  "/ai/teach-a-machine/", "/ai/teach-a-machine/app.css", "/ai/teach-a-machine/engine.js", "/ai/teach-a-machine/app.js",
  "/ai/noise-to-picture/", "/ai/noise-to-picture/app.css", "/ai/noise-to-picture/engine.js", "/ai/noise-to-picture/app.js",
  "/ai/surround-studio/", "/ai/surround-studio/studio.css", "/ai/surround-studio/studio.mjs", "/ai/surround-studio/moves.mjs", "/ai/surround-studio/files.mjs", "/ai/surround-studio/engine.mjs", "/ai/surround-studio/stage.mjs", "/ai/surround-studio/xr.mjs", "/ai/surround-studio/offline.mjs", "/ai/surround-studio/sand.bin", "/ai/surround-studio/split/split.mjs", "/ai/surround-studio/split/spectrum.mjs", "/ai/surround-studio/split/unet.mjs", "/ai/surround-studio/split/worker.mjs", "/assets/cards/ai-surround.webp",
  "/science/sand-sphere/look.mjs", "/science/sand-sphere/grains.mjs", "/science/matter/optics/vendor/three-0.160.0/three.module.min.js",
  "/styles.css", "/frame.js", "/feedback.js", "/assets/fonts/montserrat-var.woff2", "/assets/fonts/inter-latin-var.woff2", "/learning/depth.css", "/learning/path.js",
  "/chl-assets/codex-hive-mark-1x.webp", "/chl-assets/codex-hive-mark-2x.webp", "/chl-assets/codex-hive-mark-3x.webp", "/chl-assets/codex-hive-mark-1x.png",
  "/assets/brand/academy-wordmark-dark-360.webp", "/favicon.ico", "/assets/brand/favicon-32.png", "/assets/brand/apple-touch-icon.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(new Request(u, { cache: "no-cache" })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(moveBig().then(function () { return caches.keys(); }).then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("hive-ai-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  var u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(BIG.test(u.pathname) ? savedFirst(e, r) : networkFirst(e, r));
});

// Big files that an older version had already downloaded are kept, so nobody downloads them twice.
function moveBig() {
  return Promise.all([caches.open(KEEP), caches.keys()]).then(function (a) {
    return Promise.all(a[1].filter(function (k) { return k.indexOf("hive-ai-") === 0; }).map(function (k) {
      return caches.open(k).then(function (c) { return c.keys().then(function (rs) {
        return Promise.all(rs.filter(function (r) { return BIG.test(new URL(r.url).pathname); }).map(function (r) {
          return c.match(r).then(function (res) { return a[0].put(r, res); }).then(function () { return c.delete(r); });
        }));
      }); });
    }));
  }).catch(function () {});
}

function savedFirst(e, r) {
  return caches.open(KEEP).then(function (c) {
    return c.match(r, { ignoreSearch: true }).then(function (kept) {
      return kept || fetch(r).then(function (res) {
        if (res && res.ok) e.waitUntil(c.put(r, res.clone()).catch(function () {}));
        return res;
      });
    });
  });
}

function networkFirst(e, r) {
  var fromNet = fetch(r).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(r, copy); });
    }
    return res;
  });
  e.waitUntil(fromNet.catch(function () {}));
  return caches.open(CACHE).then(function (c) {
    return c.match(r).then(function (same) { return same || c.match(r, { ignoreSearch: true }); }).then(function (cached) {      // the very same version first
      if (!cached) return fromNet.catch(function () { return r.mode === "navigate" ? c.match("/ai/") : Response.error(); });
      return Promise.race([
        fromNet,
        new Promise(function (resolve) { setTimeout(function () { resolve(cached); }, 3000); })
      ]).catch(function () { return cached; });
    });
  });
}
