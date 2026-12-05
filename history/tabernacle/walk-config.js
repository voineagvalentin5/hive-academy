// Walk mode for the Tabernacle (lesson3d/walk.js). Everything here is in the model's own metres and axes
// (model/tabernacle-parts.json: x east, y up from the court's ground, z south); the model uses a cubit of 0.4445 m.
// Nothing here is new lesson text: the names and facts that walk mode shows are the lesson's own (parts.js, via sections.js).
const T = { x0: -17.78, x1: -4.445, veil: -13.335, half: 2.2225 }; // the tent
const C = { hx: 22.225, hz: 11.1125 }; // the court

export default {
  eye: 1.6,          // metres from the floor to the eyes
  radius: 0.28,      // how close a walker can come to a wall
  stepUp: 0.45,      // the highest step a walker climbs without teleporting
  maxDrop: 2.0,      // the deepest drop a walker steps down
  speed: 1.6,        // metres a second (running eases up to 3.5 times this)
  bounds: { x: [-235, 235], z: [-235, 235] },
  // the nodes that are floor (walked on) and the ones a walker passes through (curtains and the tent's coverings)
  floors: /^(Ground)$/,
  pads: [{ x: [-22.3, 22.3], z: [-11.2, 11.2], y: 0, kind: 'sand', color: '#d8c39a' }], // the court's own ground, y = 0 in the model (the terrain mesh dips a little below it)
  passable: /^(Ground|Gate_screen|Tent_door_screen|In_veil|In_veil_hooks|Cover_.*|Tent_bars|.*_pillar_bases|.*_sockets|Camp_.*)$/,
  // the selections that are objects (shown as a floating hologram in HUD space); everything else is a place
  grid: { r: 30 }, // a fine floor grid round the walker
  objects: ['altar', 'laver', 'item:1', 'item:2', 'item:3', 'item:5', 'item:6', 'item:7', 'item:8', 'item:9', 'item:10'],
  approach: 1.4,     // metres from an object at which its hologram opens by itself
  // where a walker stands for each of the lesson's places to look from, and the point they face (x, z)
  spots: {
    camp: { x: 34, z: 0, look: [-10, 0] },
    court: { x: 13, z: 5, look: [-6, 0] },
    holy: { x: -5.3, z: 0, look: [-20, 0] },
    most: { x: -14.0, z: 0, look: [-20, 0] },
  },
  start: 'camp',
  // the Solid look: colours are the picture's choices (bronze outside, gold inside, linen hangings, the dark outer covering)
  solid: {
    sky: '#6f9ad0', horizon: '#ece2cf', groundTint: '#a68d63', sun: [0.6, 0.75, 0.3], bounce: '#9a8460',
    parts: [
      [/^Ground$/, 'sand', '#c9a873'],
      [/^Court_hangings$/, 'cloth', '#efe9da'],
      [/^Court_pillar_(posts)$/, 'wood', '#7d5530'],
      [/^(Court|Gate)_pillar_(bases)$/, 'metal', '#9c6a3a'],
      [/^(Court|Gate)_pillar_(caps)$/, 'metal', '#c9c3b6'],
      [/^Gate_pillar_posts$/, 'wood', '#7d5530'],
      [/^Gate_screen$/, 'cloth', '#4a5f9c'],
      [/^Tent_door_screen$/, 'cloth', '#3e5596'],
      [/^In_veil$/, 'cloth', '#33498a'],
      [/^Cover_(linen|goat|ram)$/, 'hide'],
      [/^Cover_tachash$/, 'cloth', '#4a3f36'],
      [/^Tent_(boards|bars)$/, 'metal', '#d2a43e'],
      [/^Tent_door_pillars$/, 'metal', '#d2a43e'],
      [/^In_veil_pillars$/, 'metal', '#d2a43e'],
      [/^(Tent_sockets|In_veil_sockets)$/, 'metal', '#c9c3b6'],
      [/^Tent_door_sockets$/, 'metal', '#9c6a3a'],
      [/^In_flames$/, 'glow', '#ffb347'],
      [/^In_bread$/, 'plain', '#d9b27a'],
      [/^In_frankincense$/, 'plain', '#efe7d2'],
      [/^In_/, 'metal', '#d8aa40'],
      [/^Altar_/, 'metal', '#9c6a3a'],
      [/^Laver$/, 'metal', '#a8743e'],
      [/^Camp_levites_/, 'cloth', '#5a4a3c'],
      [/^Camp_tribes_/, 'cloth', '#4e4237'],
    ],
  },
  region(x, z) { // the place a walker is in, by the lesson's own station names
    if (x > T.x0 && x < T.x1 && Math.abs(z) < T.half) return x < T.veil ? 'most' : 'holy';
    if (Math.abs(x) < C.hx && Math.abs(z) < C.hz) return 'court';
    return 'camp';
  },
};
