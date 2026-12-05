// Walk mode for the Pont du Gard (lesson3d/walk.js; the Science aqueduct lesson uses the same world), in the model's own metres
// and axes (model/pdg-parts.json): x along the bridge from its north end, y up from low water, z toward the downstream face.
// A walker can stand on the river banks, on the ledge on top of the lowest tier and inside the water channel at the top.
// Nothing here is new lesson text.
export default {
  eye: 1.6,
  radius: 0.28,
  stepUp: 0.6,
  maxDrop: 2.5,
  minLevel: 0.5,
  minFloorY: -0.2,   // the riverbed under the low-water line is not walked on
  speed: 1.6,
  far: 700,
  bounds: { x: [-85, 245], z: [-18.5, 13.5] },
  floors: /^(Ground|T\d_ledge|T1_A\d+_core|Channel)$/,
  ghosts: [{ re: /^T3_/, above: 46 }], // the top tier's blocks hold the channel: inside it, only the channel's own walls stop a walker
  passable: /^(Ground|Water)$/,
  objects: [],
  approach: 2,
  spots: {
    main: { label: 'River bank', x: 100, z: 10, look: [40, -3] },    // the gravel bank downstream of the bridge, looking along it
    ledge: { label: 'Ledge on the lowest tier', y: 22.5, x: 70, z: -0.45, look: [140, -0.45] }, // on the ledge on top of the lowest tier
    channel: { label: 'Water channel', y: 46.7, x: 60, z: -3.18, look: [200, -3.18] }, // inside the water channel at the top
  },
  start: 'main',
  region: () => null,
  solid: {
    sky: '#6c95cf', horizon: '#ece3cf', groundTint: '#6d7148', sun: [0.4, 0.65, 0.65], bounce: '#7d7a52',
    parts: [
      [/^Ground$/, 'grass', '#7b8450'],
      [/^Water$/, 'water', '#4f7f8f'],
      [/^/, 'stone', '#cfb27c'],
    ],
  },
};
