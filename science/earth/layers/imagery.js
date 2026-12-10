// Globe imagery: NASA Blue Marble (day) + Black Marble 2016 (night lights). Hands its textures to the shared globe.
import * as THREE from 'three';
let core, day, night, tier;
const files = (q) => q === 'high' ? ['day_4k.webp', 'night_4k.webp'] : ['day_2k.webp', 'night_2k.webp'];
async function loadTextures(q) {
  const L = new THREE.TextureLoader(), base = new URL('../assets/earth/', import.meta.url);
  const [d, n] = await Promise.all(files(q).map((f) => L.loadAsync(new URL(f, base).href)));
  d.colorSpace = THREE.SRGBColorSpace; d.anisotropy = Math.min(8, core.renderer.capabilities.getMaxAnisotropy());
  for (const t of [d, n]) { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  return [d, n];
}
export default {
  id: 'imagery', title: 'Blue Marble & night lights', category: 'surface', dataMode: 'observed',
  source: { name: 'NASA Visible Earth / Earth Observatory: Blue Marble land surface, shallow water and shaded topography (day); Black Marble 2016, Suomi NPP VIIRS (night)', url: 'https://earthobservatory.nasa.gov/features/NightLights', date: 'Blue Marble composite (2002 data, MODIS); Black Marble 2016' },
  attribution: 'Imagery courtesy NASA (Visible Earth, Earth Observatory; Black Marble 2016 by Joshua Stevens using Suomi NPP VIIRS data from Miguel Román, NASA GSFC). Public domain; use does not imply NASA endorsement.',
  license: 'Public domain (NASA)',
  quality: { low: { texture: '2k' }, medium: { texture: '2k' }, high: { texture: '4k' } },
  async init(c, { quality }) { core = c; tier = quality; [day, night] = await loadTextures(quality); },
  enable() { core.globe.setImagery(day, night); },
  disable() { core.globe.setImagery(null, null); },
  update() { return false; },
  onPick(hit) {
    return null;
  },
  async setQuality(q) { if ((q === 'high') === (tier === 'high')) return; tier = q; const [d, n] = await loadTextures(q); const on = core.globe.uniforms.uHasImagery.value > 0.5; day?.dispose(); night?.dispose(); day = d; night = n; if (on) core.globe.setImagery(day, night); core.requestRender(); },
  dispose() { day?.dispose(); night?.dispose(); },
};
