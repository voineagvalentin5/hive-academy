/* Graph Stories lab · 3D model. Where walkers and taxis stand, the hill they cross, coin stacks for fares,
   and where points land on the 3D graph board. No DOM, no network. Used by story3d.js and by node tests.
   The idea it shows: the 3D walk and the graph board move together, and the board shows distance against time,
   not the shape of the ground. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HiveGraph3D = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var TRACK = { x0: -2.3, x1: 2.5 };
  /* the hill from the lesson's flat scene (home, up, across the top, down to the park), in metres of the 3D world */
  var HILL_2D = [[24, 98], [112, 36], [252, 36], [396, 98]];
  var HILL = HILL_2D.map(function (p) { return [TRACK.x0 + (p[0] - 24) / (396 - 24) * (TRACK.x1 - TRACK.x0), (98 - p[1]) / 62 * 0.95]; });
  function pathLengths(P) { var lens = [], total = 0; for (var i = 1; i < P.length; i++) { var l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); lens.push(l); total += l; } return { lens: lens, total: total }; }
  var HL = pathLengths(HILL);
  /* a point on the hill a fraction f of the way along the path (by length walked, so a steady pace is a steady f) */
  function hillAt(f) {
    f = Math.max(0, Math.min(1, f));
    var d = f * HL.total;
    for (var k = 0; k < HL.lens.length; k++) {
      if (d <= HL.lens[k] + 1e-9) { var u = d / HL.lens[k]; return [HILL[k][0] + (HILL[k + 1][0] - HILL[k][0]) * u, HILL[k][1] + (HILL[k + 1][1] - HILL[k][1]) * u]; }
      d -= HL.lens[k];
    }
    return HILL[HILL.length - 1].slice();
  }
  function trackX(d, maxD) { return TRACK.x0 + Math.max(0, Math.min(1, d / maxD)) * (TRACK.x1 - TRACK.x0); }

  /* a walker's state at time t on a piecewise graph: distance, speed (metres each second, + away, − toward home) */
  function walkerAt(pts, t, valueAt) {
    var d = valueAt(pts, t), eps = 1e-3;
    var tA = Math.max(pts[0][0], t - eps), tB = Math.min(pts[pts.length - 1][0], t + eps);
    var speed = tB > tA ? (valueAt(pts, tB) - valueAt(pts, tA)) / (tB - tA) : 0;
    if (Math.abs(speed) < 1e-6) speed = 0;
    return { d: d, speed: speed, moving: speed !== 0 };
  }

  /* fares: one coin is one dollar. Start-fee coins first, then a coin pile for each kilometre */
  function coins(plan, km, PLANS) { var p = PLANS[plan]; return { start: p.start, perKm: p.per * km, total: p.start + p.per * km }; }
  var COIN_H = 0.045;
  function coinStack(n) { var out = []; for (var i = 0; i < n; i++) out.push(i * COIN_H + COIN_H / 2); return out; }

  /* the graph board: axes in data, a canvas in pixels */
  function board(ax, W, H, pad) {
    pad = pad || { l: 110, r: 40, t: 40, b: 100 };
    var pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    return {
      X: function (v) { return pad.l + (v - ax.x.min) / (ax.x.max - ax.x.min) * pw; },
      Y: function (v) { return pad.t + ph - (v - ax.y.min) / (ax.y.max - ax.y.min) * ph; },
      pad: pad, pw: pw, ph: ph
    };
  }
  /* the part of a graph drawn so far, up to time t */
  function traceTo(pts, t, valueAt) {
    var out = pts.filter(function (p) { return p[0] < t; });
    out.push([t, valueAt(pts, t)]);
    return out;
  }

  return { TRACK: TRACK, HILL: HILL, hillLength: HL.total, hillAt: hillAt, trackX: trackX, walkerAt: walkerAt,
    coins: coins, COIN_H: COIN_H, coinStack: coinStack, board: board, traceTo: traceTo };
});
