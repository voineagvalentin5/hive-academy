// The places of the Academy site's History lessons that can be walked through, as the HUD offers them.
//
// A walk is the lesson's own 3D model at full human size (the same model the lesson's hologram draws). Its rules (where a walker can stand,
// what stops them, which part is which) are the lesson's own modules, pinned in vendor/ (tools/academy-pages/sync-scenes.mjs); the model
// itself, a .glb and the .json beside it, is data, and is read from the Academy site when a walk starts.
//
// The imports are written out so that the Pages checker can follow each one, and so that a lesson that is not listed here cannot be
// asked for: nothing is built from a name that came from anywhere else.

export const SITE = 'https://academy.codex-hive.com';

export const WALKS = {
  'pont-du-gard': {
    dir: 'history/pont-du-gard',
    name: 'The Pont du Gard',
    hud: 'pont-du-gard', // the HUD's 360° world of the same place
    load: () => Promise.all([import('./vendor/history/pont-du-gard/world.js'), import('./vendor/history/pont-du-gard/walk-config.js')]),
  },
  'great-pyramids': {
    dir: 'history/great-pyramids',
    name: 'The Great Pyramids of Giza',
    hud: 'giza',
    load: () => Promise.all([import('./vendor/history/great-pyramids/world.js'), import('./vendor/history/great-pyramids/walk-config.js')]),
  },
  'machu-picchu': {
    dir: 'history/machu-picchu',
    name: 'Machu Picchu',
    hud: 'machu-picchu',
    load: () => Promise.all([import('./vendor/history/machu-picchu/world.js'), import('./vendor/history/machu-picchu/walk-config.js')]),
  },
  'solomons-temple': {
    dir: 'history/solomons-temple',
    name: 'Solomon’s Temple',
    hud: 'solomons-temple',
    load: () => Promise.all([import('./vendor/history/solomons-temple/world.js'), import('./vendor/history/solomons-temple/walk-config.js')]),
  },
  tabernacle: {
    dir: 'history/tabernacle',
    name: 'The Tabernacle',
    hud: 'tabernacle-camp',
    load: () => Promise.all([import('./vendor/history/tabernacle/world.js'), import('./vendor/history/tabernacle/walk-config.js')]),
  },
};

// The desks: a scene that is not a place to walk but a table to sit at. Each is a folder of host-neutral modules of a lab on the Academy
// site, pinned like the walks' (vendor/languages/cuneiform/): the lab's logic (engine.js) and its desk (desk.js), which the lab's own page
// uses too, so a tablet is judged the same way in the headset and on the page. Written out for the same reason as the walks.
export const DESKS = {
  cuneiform: {
    dir: 'languages/cuneiform',
    name: 'The scribe’s desk',
    load: () => Promise.all([import('./vendor/languages/cuneiform/desk.js'), import('./vendor/languages/cuneiform/engine.js')]),
  },
};

/** The shared walk-world module (floors, walls, parts and the two looks), loaded when the first walk starts. */
export const loadWalkWorld = () => import('./vendor/lesson3d/walk-world.js');
