// How the desk looks on the lab's page: clay and wood with a surface, shadows from the lamp, and a softer flame.
//
// The desk itself (desk.js, tablet.js) is shared with the headset version and stays as it is; this file only changes materials and lights
// on the page. Without the two pictures the desk keeps its plain look, and nothing here affects what counts as a right answer.
import * as THREE from 'three';

const IMG = '/languages/cuneiform/img/';

/** Returns { shadows, lighter }: call shadows() before each frame, and lighter() once on a device that draws too slowly. */
export function dressDesk({ renderer, desk }) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // drawn again only when the lamp has moved

  desk.light.color.set(0xffd3a0);
  desk.light.castShadow = true;
  desk.light.shadow.mapSize.set(1024, 1024);
  desk.light.shadow.camera.near = 0.03;
  desk.light.shadow.camera.far = 2.5;
  desk.light.shadow.normalBias = 0.004;
  desk.light.shadow.radius = 5;
  const sky = desk.group.children.find((o) => o.isHemisphereLight);
  sky.color.set(0x9fb0c8);
  sky.intensity = 1.05;
  sky.groundColor.set(0x3a2a1e);

  let light = false; // the lighter look, for slow devices
  const { face, body } = desk.tablet;
  const table = desk.group.getObjectByName('table');
  face.material.color.set(0xb99a78);
  body.material.color.set(0xa98a69);
  for (const o of [face, table]) o.receiveShadow = true;
  body.castShadow = body.receiveShadow = true;
  const bowl = desk.lamp.children.find((o) => o.isMesh && o.material.metalness > 0);
  Object.assign(bowl.material, { metalness: 0.2, roughness: 0.5 }); // nothing here for polished metal to mirror
  bowl.material.emissive.set(0x5a3a14);
  // the lamp's own bowl throws none: it would hide the tablet from its flame

  const load = (name, done) => new THREE.TextureLoader().load(IMG + name, done, undefined, () => {});
  load('clay.webp', (t) => {
    if (light) return;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    const grain = (material, scale, bump) => {
      material.onBeforeCompile = (s) => {
        s.uniforms.grain = { value: t };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGrain;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvGrain=(position.xy+position.z*vec2(.7,.9))*${scale.toFixed(1)};`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grain;varying vec2 vGrain;')
          .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 g=texture2D(grain,vGrain).xyz;diffuseColor.rgb*=.42+.72*g.z;')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nvec2 gb=(g.xy*2.-1.)*${bump.toFixed(2)};normal=normalize(normal+normalize(dFdx(-vViewPosition))*gb.x+normalize(dFdy(-vViewPosition))*gb.y);`);
      };
      material.needsUpdate = true;
    };
    grain(face.material, 4.2, 0.34);
    grain(body.material, 4.2, 0.45);
  });
  load('wood.webp', (t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    Object.assign(table.material, { map: t, roughness: 0.68 });
    table.material.color.set(0x8d8f8c);
    table.material.needsUpdate = true;
  });

  const last = new THREE.Vector3(Infinity, 0, 0);
  const shadows = () => {
    if (desk.lamp.position.equals(last)) return;
    last.copy(desk.lamp.position);
    renderer.shadowMap.needsUpdate = true;
  };
  const lighter = () => {
    light = true;
    desk.light.castShadow = false;
    renderer.setPixelRatio(1);
    for (const o of [face, body]) { o.material.onBeforeCompile = () => {}; o.material.customProgramCacheKey = () => 'plain'; o.material.needsUpdate = true; }
    face.material.color.multiplyScalar(0.78);
    body.material.color.multiplyScalar(0.78);
    table.material.needsUpdate = true;
  };
  return { shadows, lighter };
}
