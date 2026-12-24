/* Hive Academy Languages: works offline after one visit.
   Network first, so a new version shows up right away; if the network is slow (3 seconds) or gone, the copy kept on this
   device is used instead. Only same-origin GET requests are stored. Nothing from another host is ever cached or fetched.
   Change CACHE when the file list changes. */
var CACHE = "hive-languages-v2";
var CORE = ["/languages/", "/languages/languages.css", "/languages/offline.js",
  "/languages/cuneiform/", "/languages/cuneiform/app.css", "/languages/cuneiform/app.js", "/languages/cuneiform/dress.js", "/languages/cuneiform/img/clay.webp", "/languages/cuneiform/img/wood.webp",
  "/languages/cuneiform/engine.js", "/languages/cuneiform/clay.js", "/languages/cuneiform/tablet.js", "/languages/cuneiform/desk.js",
  "/math/labs/lab3d.css",
  "/science/matter/optics/vendor/three-0.160.0/three.module.min.js", "/science/matter/optics/vendor/three-0.160.0/addons/controls/OrbitControls.js",
  "/styles.css", "/nav-hub.css?v=20261205nav", "/hub-cards.css", "/learning/depth.css", "/frame.js", "/feedback.js", "/assets/fonts/inter-latin-var.woff2", "/assets/fonts/montserrat-var.woff2",
  "/chl-assets/codex-hive-mark-1x.webp", "/chl-assets/codex-hive-mark-2x.webp", "/chl-assets/codex-hive-mark-1x.png",
  "/assets/brand/academy-wordmark-dark-360.webp", "/assets/brand/academy-icon-128.webp", "/assets/cards/languages-cuneiform.webp", "/favicon.ico"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("hive-languages-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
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
      if (!cached) return fromNet.catch(function () { return r.mode === "navigate" ? c.match("/languages/") : Response.error(); });
      return Promise.race([
        fromNet,
        new Promise(function (resolve) { setTimeout(function () { resolve(cached); }, 3000); })
      ]).catch(function () { return cached; });
    });
  });
}
