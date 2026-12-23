// Solomon’s Temple as the 360° look-around (lesson3d/viewer.js), the selectable parts (lesson3d/sections.js) and the hologram
// (lesson3d/holo.js) know it. The lesson names this file in <html data-world="...">.
import * as parts from './parts.js';
import { shapes } from './holo-shapes.js';

export default {
  id: 'solomons-temple',
  dir: new URL('./', import.meta.url).href, // img/ and model/ are inside
  // the pictures are img/<file>-<size>.webp (size 640, 1280, 3072, 6144), the ID maps img/<ids>-<size>.png (3072, 6144);
  // zenith and nadir are the colours the picture fades into above and below its band: the mean of its top and its bottom rows
  lights: {
    morning: { name: 'Morning', file: 'temple-morning', zenith: '#273a61', nadir: '#b29c70' },
    evening: { name: 'Evening', file: 'temple-evening', zenith: '#354068', nadir: '#3b403a' },
  },
  defaultLight: 'morning',
  band: [-25, 65], // degrees below and above the horizon that the pictures cover
  start: { yaw: 0, pitch: 8, hfov: 84 }, // degrees: the view you first see
  ids: 'temple-ids',
  minSeen: 40, // a part smaller than this many pixels of the 6144-wide map counts as out of sight
  model: { glb: 'model/solomon-temple-parts.glb', info: 'model/solomon-temple-parts.json' },
  tags: { published: 'Scripture', model: 'Model' }, // what the label on each fact in the panel says
  outOfSight: 'From the viewpoint where the picture was taken, this part is hidden or too small to make out. The hologram still shows it.',
  defaultLesson: 'history',
  parts,
  shapes,
};
