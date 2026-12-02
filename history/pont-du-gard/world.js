// The Pont du Gard as the 360° look-around (lesson3d/viewer.js), the selectable parts (lesson3d/sections.js) and the
// hologram (lesson3d/holo.js) know it. The History and the Science lessons both name this file in <html data-world="...">.
import * as parts from './parts.js';
import { shapes } from './holo-shapes.js';

export default {
  id: 'pont-du-gard',
  dir: new URL('./', import.meta.url).href, // img/ and model/ are inside
  // the pictures are img/<file>-<size>.webp (size 640, 1280, 3072, 6144), the ID maps img/<ids>-<size>.png (3072, 6144)
  lights: {
    sunset: { name: 'Sunset', file: 'pdg-sunset', zenith: '#3b3578', nadir: '#2a2a20' },
    golden: { name: 'Golden hour', file: 'pdg-golden', zenith: '#3c5a94', nadir: '#6a6244' },
  },
  defaultLight: 'sunset',
  band: [-25, 65], // degrees below and above the horizon that the pictures cover
  start: { yaw: 0, pitch: 9, hfov: 86 }, // degrees: the view you first see
  ids: 'pdg-ids',
  model: { glb: 'model/pdg-parts.glb', info: 'model/pdg-parts.json' },
  tags: { published: 'Published', model: 'Model' }, // what the label on each fact in the panel says
  outOfSight: 'From the gravel bank where the picture was taken, this part is out of sight. The hologram still shows it.',
  defaultLesson: 'history',
  parts,
  shapes,
};
