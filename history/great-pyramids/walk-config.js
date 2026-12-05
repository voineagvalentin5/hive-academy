// Walk mode for the Giza plateau (lesson3d/walk.js), in the model's own metres and axes (model/giza-parts.json). The walker
// stays on the ground outside the monuments, or goes to the King's Chamber and the Queen's Chamber (the "Look from" places
// below, or a double click / teleport); the narrow passages are too low to walk upright and are left to the hologram.
// Nothing here is new lesson text.
export default {
  eye: 1.6,
  radius: 0.3,
  stepUp: 0.6,
  maxDrop: 2.5,
  minLevel: 0.55,
  speed: 1.8,
  far: 2400,
  bounds: { x: [-700, 675], z: [-225, 1000] },
  floors: /^(Ground|In_(kings|queens|antechamber|gallery|horizontal))$/,
  passable: /^(Ground|.*_apex|.*_casing|In_(ascending|descending|subterranean|tail|void|relieving))$/,
  objects: [],
  approach: 2,
  spots: {
    main: { label: 'Outside, by the Great Pyramid', x: 190, z: 140, look: [0, 0] },   // south-east of the Great Pyramid, looking at it past its small pyramids
    kings: { label: 'King’s Chamber', y: 42.1, x: -3.5, z: 6.15, look: [5, 6.15] },
    queens: { label: 'Queen’s Chamber', y: 20.1, x: 0, z: -2.5, look: [0, 1.3] },
    sphinx: { label: 'The Sphinx', x: 345, z: 395, look: [300, 432] },
  },
  start: 'main',
  region: () => null,
  solid: {
    sky: '#6f98d2', horizon: '#efe2c6', groundTint: '#c4a46c', sun: [0.55, 0.75, 0.35], bounce: '#c2a26c', fogNear: 0.2,
    parts: [
      [/^Ground$/, 'sand', '#d4b27a'],
      [/^(Khufu|Khafre|Menkaure)_casing$/, 'stone', '#e7dcc2'],
      [/^(Khufu|Khafre|Menkaure)_apex$/, 'stone', '#e2d6b8'],
      [/^(Khufu|Khafre|Menkaure)$/, 'stone', '#d2bb88'],
      [/^Queen_/, 'stone', '#ccb584'],
      [/^Sphinx_/, 'rock', '#c49d63'],
      [/^Temple_/, 'stone', '#c7b38a'],
      [/^Field_/, 'stone', '#cfba8e'],
      [/^In_kings$/, 'stone', '#9a6b5e'],
      [/^In_/, 'stone', '#cdb88c'],
    ],
  },
};
