// Machu Picchu as the 360° look-around (lesson3d/viewer.js), the selectable parts (lesson3d/sections.js) and the hologram
// (lesson3d/holo.js) know it. The lesson names this file in <html data-world="...">.
import * as parts from './parts.js';
import { shapes } from './holo-shapes.js';

export default {
  id: 'machu-picchu',
  dir: new URL('./', import.meta.url).href, // img/ and model/ are inside
  // the pictures are img/<file>-<size>.webp (size 640, 1280, 3072, 6144), the ID maps img/<ids>-<size>.png (3072, 6144);
  // zenith and nadir are the colours the picture fades into above and below its band: the mean of its top and its bottom rows
  lights: {
    morning: { name: 'Morning', file: 'machu-morning', zenith: '#26385f', nadir: '#6f7c66' },
    sunset: { name: 'Sunset', file: 'machu-sunset', zenith: '#3c466f', nadir: '#7b7466' },
  },
  defaultLight: 'morning',
  band: [-25, 65], // degrees below and above the horizon that the pictures cover
  start: { yaw: -150, pitch: 0, hfov: 84 }, // degrees: the view you first see, from the hill towards the main plaza and the Temple of the Sun (a positive yaw turns left)
  ids: 'machu-ids',
  minSeen: 60, // a part smaller than this many pixels of the 6144-wide map counts as out of sight
  model: { glb: 'model/machu-picchu-parts.glb', info: 'model/machu-picchu-parts.json' },
  tags: { published: 'Published', model: 'Model' }, // what the label on each fact in the panel says
  outOfSight: 'From the viewpoint where the picture was taken, this part is hidden or too far off to make out. The hologram still shows it.',
  defaultLesson: 'history',
  parts,
  shapes,
};
