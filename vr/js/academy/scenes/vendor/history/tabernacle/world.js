// The Tabernacle as the 360° look-around (lesson3d/viewer.js), the selectable parts (lesson3d/sections.js) and the hologram
// (lesson3d/holo.js) know it. The lesson names this file in <html data-world="...">.
//
// Four places to look from ("stations"), each with its own pictures and its own map of the parts:
//   camp   the lookout over the court and the camp, in the morning or the evening (the first view);
//   court  a spot in the court, a few metres from the tent's door, in the morning or the evening;
//   holy   inside the tent, in the Holy Place, lit by the seven lamps;
//   most   inside the Most Holy Place, behind the veil, with the ark.
import * as parts from './parts.js';
import { shapes } from './holo-shapes.js';

export default {
  id: 'tabernacle',
  dir: new URL('./', import.meta.url).href, // img/ and model/ are inside
  // the pictures are img/<file>-<size>.webp (size 640, 1280, 3072, 6144), the ID maps img/<ids>-<size>.png (3072, 6144)
  stations: {
    camp: {
      name: 'The camp, from the lookout',
      lights: {
        morning: { name: 'Morning', file: 'tabernacle-morning', zenith: '#314876', nadir: '#49524f' },
        evening: { name: 'Evening', file: 'tabernacle-evening', zenith: '#495d8f', nadir: '#605d57' },
      },
      defaultLight: 'morning',
      band: [-25, 65], // degrees below and above the horizon that the pictures cover
      start: { yaw: 0, pitch: 8, hfov: 84 }, // degrees: the view you first see
      ids: 'tabernacle-ids',
      minSeen: 40, // a part smaller than this many pixels of the 6144-wide map counts as out of sight (the bronze basin, about 60, is the smallest the picture shows)
      dive: { court: { yaw: 0, pitch: -1 } }, // where to turn toward before going to another station
    },
    court: {
      name: 'In the court, near the tent',
      lights: {
        morning: { name: 'Morning', file: 'tabernacle-court-morning', zenith: '#3a4f77', nadir: '#464f4a' },
        evening: { name: 'Evening', file: 'tabernacle-court-evening', zenith: '#53628d', nadir: '#5d5a52' },
      },
      defaultLight: 'morning',
      band: [-30, 70],
      start: { yaw: -22, pitch: 5, hfov: 72 },
      ids: 'tabernacle-court-ids',
      minSeen: 40,
      dive: { holy: { yaw: -23, pitch: 3 }, camp: { yaw: 180, pitch: 6 } },
    },
    holy: {
      name: 'Inside the tent: the Holy Place',
      lights: { lamp: { name: 'Lamplight', file: 'tabernacle-holy-lamp', zenith: '#723a11', nadir: '#431b06' } },
      defaultLight: 'lamp',
      band: [-58, 72],
      closed: true, // a room: the view cannot tilt so far that the plain colour above or below the picture shows
      start: { yaw: 0, pitch: -4, hfov: 92 },
      ids: 'tabernacle-holy-ids',
      minSeen: 40,
      dive: { most: { yaw: 0, pitch: 2 }, court: { yaw: 180, pitch: 0 } },
    },
    most: {
      name: 'Inside the tent: the Most Holy Place',
      lights: { lamp: { name: 'Lamplight', file: 'tabernacle-most-lamp', zenith: '#3d1605', nadir: '#371705' } },
      defaultLight: 'lamp',
      band: [-58, 72],
      closed: true,
      start: { yaw: -45, pitch: -12, hfov: 86 },
      ids: 'tabernacle-most-ids',
      minSeen: 40,
      dive: { holy: { yaw: 180, pitch: 2 } },
    },
  },
  defaultStation: 'camp',
  model: { glb: 'model/tabernacle-parts.glb', info: 'model/tabernacle-parts.json' },
  tags: { published: 'Scripture', model: 'Model' }, // what the label on each fact in the panel says
  outOfSight: 'From the viewpoint where the picture was taken, this part is hidden or too small to make out. The hologram still shows it.',
  defaultLesson: 'history',
  parts,
  shapes,
};
