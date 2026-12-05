// Walk mode for Solomon's Temple (lesson3d/walk.js), in the model's own metres and axes (model/solomon-temple-parts.json):
// y = 0 is the top of the platform the court stands on; the house faces east (+x). The model uses a cubit of 0.4445 m.
// Nothing here is new lesson text: names and facts come from the lesson's parts.js through sections.js.
export default {
  eye: 1.6,
  radius: 0.28,
  stepUp: 0.45,
  maxDrop: 2.0,
  speed: 1.6,
  far: 600,
  bounds: { x: [-63, 85], z: [-27, 99] }, // the platform: its edge is a drop of many metres, so a walker stays on top
  pads: [{ x: [-63.5, 85.5], z: [-27.5, 99.5], y: 0, kind: 'stone', color: '#cdbf9e' }], // the platform's paved top
  floors: /^(Court_floor|In_floor)$/,
  passable: /^(Ground|Court_floor|In_floor|House_porch|House_roof|House_porch_roof|House_chamber_roofs|House_windows|Court_beams|Platform_wall|Palace_roof_\d|Laver_\d+)$/,
  // the model draws the house's east wall closed: its doorway (an approximation of its place and size) lets a walker in
  doors: [{ x: [12.9, 15.7], z: [-1.3, 1.3], frame: { x: 15.14, x2: 13.31, span: [-1.3, 1.3], y: 0, h: 4.4 } }],
  objects: ['altar', 'sea', 'pillar:1', 'pillar:2', 'stand:1', 'stand:2', 'stand:3', 'stand:4', 'stand:5', 'stand:6', 'stand:7', 'stand:8', 'stand:9', 'stand:10',
    'item:2', 'item:3', 'item:4', 'item:5'],
  approach: 1.6,
  spots: {
    main: { label: 'The court', x: 46, z: 3, look: [0, 0] }, // in the court, inside its east gate, facing the altar and the house
    porch: { label: 'The porch', x: 22, z: 0, look: [0, 0] },
    inside: { label: 'Inside the house', x: 12, z: 0, look: [-20, 0] },
  },
  start: 'main',
  region: () => null,
  solid: {
    sky: '#6e98cf', horizon: '#eee4d0', groundTint: '#9c8664', sun: [0.65, 0.7, 0.3], bounce: '#a08a66',
    parts: [
      [/^Ground$/, 'rock', '#a48f6c'],
      [/^Platform_wall$/, 'stone', '#c8bb9b'],
      [/^Court_floor$/, 'stone', '#d3c7aa'],
      [/^Court_(wall|gate)$/, 'stone', '#d9cfb6'],
      [/^Court_beams$/, 'wood', '#7a4e2c'],
      [/^House_(walls|porch|chambers)$/, 'stone', '#e0d6bd'],
      [/^House_windows$/, 'wood', '#5a3a22'],
      [/^House_(roof|porch_roof|chamber_roofs)$/, 'wood', '#7a4e2c'],
      [/^Pillar_/, 'metal', '#a06e3a'],
      [/^(Sea_|Stand_|Laver_|Altar_)/, 'metal', '#9c6a38'],
      [/^In_/, 'metal', '#d7a83f'],
      [/^Palace_roof_/, 'wood', '#6f4a2b'],
      [/^Palace_/, 'stone', '#d4c9ad'],
    ],
  },
};
