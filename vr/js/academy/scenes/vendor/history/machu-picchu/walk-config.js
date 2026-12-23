// Walk mode for Machu Picchu (lesson3d/walk.js), in the model's own metres and axes (model/machu-picchu-parts.json: x east,
// y up from the main plaza, z south). Nothing here is new lesson text.
export default {
  eye: 1.6,
  far: 1400,         // metres at which the drawing has faded out: far enough for Huayna Picchu
  radius: 0.3,
  stepUp: 1.35,      // the model's terraces and platforms have no stairs of their own, so a walker climbs a low wall (the upper plaza's 1.3 m step) but not a 2.8 m terrace: teleport for those
  maxDrop: 3.0,
  minLevel: 0.5,     // the model's ground is coarse, so slopes up to 60° count as walkable
  speed: 1.8,
  bounds: { x: [-130, 270], z: [-270, 400] },
  floors: /^(Ground|Plaza_.*|Sacred_platform|Sun_platform|Inti_hill\d|Inti_stair|Terraces|Water_stair|Water_basins)$/,
  passable: /^(Ground|Ridge|Plaza_.*|Sacred_platform|Sun_platform|Inti_hill\d|Inti_stair|Terraces|Water_.*|Sacred_niches)$/,
  objects: ['inti:1'],
  approach: 2.5,
  spots: { main: { x: -40, z: -58, look: [0, 0] } }, // at the foot of the Intihuatana's hill, looking over the main plaza
  start: 'main',
  region: () => null,
  solid: {
    sky: '#7c9cc4', horizon: '#dfe3e2', groundTint: '#5f6b4a', sun: [0.4, 0.7, -0.5], bounce: '#6f7451', fogNear: 0.35,
    parts: [
      [/^Ground$/, 'grass', '#6f8048'],
      [/^Ridge$/, 'rock', '#5f6e4c'],
      [/^Terraces$/, 'grass', '#7a8a4a'],
      [/^Plaza_/, 'grass', '#8a9a58'],
      [/^Sun_rock$/, 'rock', '#8d877c'],
      [/^Water_canal$/, 'stone', '#9a958a'],
      [/^/, 'stone', '#a8a397'],
    ],
  },
};
