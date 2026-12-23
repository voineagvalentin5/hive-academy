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
  // where Walk takes the walker when a part is chosen with its button (lesson3d/walk.js): on the open ground in front of it,
  // far enough back to see the whole of it, facing it. A name is one of the spots above.
  partSpots: {
    plateau: 'main',
    'pyramid:khufu': { x: 0, z: 215, look: [0, 0] },                 // south of the Great Pyramid
    'pyramid:khafre': { x: -120, z: 250, look: [-340, 340] },         // north-east of Khafre, past its mortuary temple
    'pyramid:menkaure': { x: -440, z: 690, look: [-581, 740] },       // east of Menkaure
    queens: { x: 175, z: 135, look: [162, -15] },                    // south of the Great Pyramid's three small pyramids
    'queen:1': { x: 175, z: 135, look: [162, -75] },
    'queen:2': { x: 175, z: 135, look: [162, -15] },
    'queen:3': { x: 175, z: 120, look: [162, 45] },
    'queen:4': { x: -560, z: 935, look: [-532, 846] },               // south of Menkaure's three small pyramids
    'queen:5': { x: -585, z: 935, look: [-585, 846] },
    'queen:6': { x: -620, z: 935, look: [-630, 846] },
    sphinx: 'sphinx',
    temples: { x: 360, z: 540, look: [300, 460] },                   // south-east of the valley temple and the Sphinx Temple
    'temple:1': { x: 40, z: 335, look: [40, 406] },                   // beside the middle of the causeway
    'temple:2': { x: 360, z: 540, look: [287, 470] },
    'temple:3': { x: 450, z: 480, look: [372, 432] },
    'temple:4': { x: -120, z: 330, look: [-207, 340] },
    fields: { x: 330, z: 0, look: [245, 0] },                        // east of the eastern field of tombs
    'field:1': { x: 330, z: 0, look: [245, 0] },
    'field:2': { x: -345, z: 10, look: [-225, 10] },                  // west of the western field of tombs
    inside: 'kings',
  },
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
