// The Great Pyramids of Giza as the 360° look-around (lesson3d/viewer.js), the selectable parts (lesson3d/sections.js) and
// the hologram (lesson3d/holo.js) know them. The lesson names this file in <html data-world="...">.
import * as parts from './parts.js';
import { shapes } from './holo-shapes.js';

export default {
  id: 'great-pyramids',
  dir: new URL('./', import.meta.url).href, // img/ and model/ are inside
  // the pictures are img/<file>-<size>.webp (size 640, 1280, 3072, 6144), the ID maps img/<ids>-<size>.png (3072, 6144);
  // zenith and nadir are the colours the picture fades into above and below its band: the mean of its top and its bottom rows
  lights: {
    morning: { name: 'Morning', file: 'giza-morning', zenith: '#223258', nadir: '#b59f64' },
    sunset: { name: 'Sunset', file: 'giza-sunset', zenith: '#3e456f', nadir: '#585042' },
  },
  defaultLight: 'morning',
  band: [-25, 65], // degrees below and above the horizon that the pictures cover
  start: { yaw: 0, pitch: 8, hfov: 84 }, // degrees: the view you first see
  ids: 'giza-ids',
  minSeen: 60, // a part smaller than this many pixels of the 6144-wide map (Khafre's mortuary temple, 28) counts as out of sight
  model: { glb: 'model/giza-parts.glb', info: 'model/giza-parts.json' },
  tags: { published: 'Published', model: 'Model' }, // what the label on each fact in the panel says
  outOfSight: 'From the viewpoint where the picture was taken, this part is hidden or too far off to make out. The hologram still shows it.',
  defaultLesson: 'history',
  parts,
  shapes,
};
