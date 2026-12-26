/* Hive Academy Math: works offline after one visit.
   Network first, so a new version shows up right away; if the network is slow (3 seconds) or gone, the copy kept on this
   device is used instead. Only same-origin GET requests are stored. Nothing from another host is ever cached or fetched.
   Change CACHE when the file list changes. */
var CACHE = "hive-math-v16";
var CORE = ["/math/bloom/", "/math/bloom/flower.svg", "/math/algebra/", "/math/expressions/", "/math/linear/", "/assets/cards/math-expressions.webp", "/assets/cards/math-linear.webp",
  "/nav-hub.css?v=20261205nav", "/hub-cards.css", "/learning/img/times/L2.webp", "/learning/img/ratios/L2.webp", "/learning/img/balance/L2.webp", "/assets/cards/math-graphs.webp", "/assets/badges/practice-256.webp", "/assets/badges/practice-512.webp", "/assets/badges/ratios-256.webp", "/assets/badges/ratios-512.webp", "/assets/badges/equations-256.webp", "/assets/badges/equations-512.webp", "/assets/badges/graphs-256.webp", "/assets/badges/graphs-512.webp",
  "/learning/depth.css", "/learning/depth.js", "/learning/path.js", "/learning/matter.json", "/learning/academy.json", "/learning/stories.json", "/learning/phonics.json",
  "/math/", "/math/new-labs/engine.js", "/math/new-labs/app.js", "/math/new-labs/app.css",
  "/math/fractions/", "/assets/cards/math-fractions.webp", "/math/integers/", "/assets/cards/math-integers.webp", "/math/geometry/", "/assets/cards/math-geometry.webp", "/math/probability/", "/assets/cards/math-probability.webp", "/math/trigonometry/", "/assets/cards/math-trigonometry.webp", "/math/growth/", "/assets/cards/math-growth.webp", "/math/math.css", "/math/landing.js", "/math/offline.js",
  "/math/labs/lab.css", "/math/labs/lab.js", "/math/labs/frame3d.js", "/math/labs/lab3d.css", "/math/labs/lab3d.js",
  "/math/ratios/", "/math/ratios/app.css", "/math/ratios/engine.js", "/math/ratios/app.js", "/math/ratios/recipe3d.html", "/math/ratios/recipe3d.js", "/math/ratios/ratio3d-model.js",
  "/math/balance/", "/math/balance/app.css", "/math/balance/engine.js", "/math/balance/app.js",
  "/math/balance/scale3d.html", "/math/balance/scale3d.css", "/math/balance/scale3d.js", "/math/balance/scale-physics.js",
  "/science/matter/optics/vendor/three-0.160.0/three.module.min.js", "/science/matter/optics/vendor/three-0.160.0/addons/controls/OrbitControls.js", "/science/matter/optics/photonics-darkroom.js",
  "/math/graphs/", "/math/graphs/app.css", "/math/graphs/engine.js", "/math/graphs/app.js", "/math/graphs/story3d.html", "/math/graphs/story3d.js", "/math/graphs/graph3d-model.js",
  "/math/times-tables/", "/math/times-tables/app.css", "/math/times-tables/engine.js", "/math/times-tables/app.js",
  "/styles.css", "/frame.js", "/feedback.js", "/assets/fonts/montserrat-var.woff2", "/assets/fonts/inter-latin-var.woff2",
  "/assets/cards/math-times.webp", "/assets/cards/math-ratios.webp", "/assets/cards/math-balance.webp", "/assets/cards/hist-uruk.webp", "/assets/cards/note-comb.webp",
  "/chl-assets/codex-hive-mark-1x.webp", "/chl-assets/codex-hive-mark-2x.webp", "/chl-assets/codex-hive-mark-1x.png",
  "/assets/brand/academy-wordmark-dark-360.webp", "/assets/badges/math-256.webp", "/assets/badges/math-512.webp",
  "/assets/badges/math-256.png", "/favicon.ico"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("hive-math-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  var u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(networkFirst(e, r));
});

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
    return c.match(r, { ignoreSearch: true }).then(function (cached) {
      if (!cached) return fromNet.catch(function () { return r.mode === "navigate" ? c.match("/math/") : Response.error(); });
      return Promise.race([
        fromNet,
        new Promise(function (resolve) { setTimeout(function () { resolve(cached); }, 3000); })
      ]).catch(function () { return cached; });
    });
  });
}
