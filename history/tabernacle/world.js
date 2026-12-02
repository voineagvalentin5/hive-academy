// The Tabernacle as the 360° look-around (lesson3d/viewer.js), the selectable parts (lesson3d/sections.js) and the hologram
// (lesson3d/holo.js) know it. The lesson names this file in <html data-world="...">.
import * as parts from './parts.js';
import { shapes } from './holo-shapes.js';

export default {
  id: 'tabernacle',
  dir: new URL('./', import.meta.url).href, // img/ and model/ are inside
  // the pictures are img/<file>-<size>.webp (size 640, 1280, 3072, 6144), the ID maps img/<ids>-<size>.png (3072, 6144)
  lights: {
    morning: { name: 'Morning', file: 'tabernacle-morning', zenith: '#314876', nadir: '#49524f' },
    evening: { name: 'Evening', file: 'tabernacle-evening', zenith: '#495d8f', nadir: '#605d57' },
  },
  defaultLight: 'morning',
  band: [-25, 65], // degrees below and above the horizon that the pictures cover
  start: { yaw: 0, pitch: 8, hfov: 84 }, // degrees: the view you first see
  ids: 'tabernacle-ids',
  minSeen: 40, // a part smaller than this many pixels of the 6144-wide map counts as out of sight (the bronze basin, about 60, is the smallest the picture shows)
  model: { glb: 'model/tabernacle-parts.glb', info: 'model/tabernacle-parts.json' },
  tags: { published: 'Scripture', model: 'Model' }, // what the label on each fact in the panel says
  outOfSight: 'From the viewpoint where the picture was taken, this part is hidden or too small to make out. The hologram still shows it.',
  defaultLesson: 'history',
  parts,
  shapes,
};
