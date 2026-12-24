// A small Earth that shows where the parcel is and which way the planet turns. It has no part in the calculation.
import * as THREE from '/tour/vendor/build/three.module.js';
import { createEarth, onGlobe } from '../lab-core/earth.mjs';

export function createWindGlobe(canvas) {
  const LON = 15, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20), globe = new THREE.Group(); camera.position.z = 5.75; scene.add(globe);
  const earth = createEarth(THREE, { detail: 'low', fill: 0.5, limb: 0.6, glow: 0.7, glint: 0.3, onChange: () => draw() }); earth.setSun(new THREE.Vector3(-0.35, 0.45, 1)); globe.add(earth.surface); scene.add(earth.halo);
  const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }), tube = (points, r, material, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), 96, r, 8, closed), material);
  // west to east in front of the globe, a little south of the equator so it never covers the marker
  const spin = Array.from({ length: 25 }, (_, i) => { const a = -0.95 + 1.9 * i / 24; return new THREE.Vector3(Math.sin(a) * 1.16, 0, Math.cos(a) * 1.16); }), blue = flat(0x8fdcec), arc = tube(spin, 0.017, blue), head = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.17, 20), blue);
  head.position.copy(spin.at(-1)); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), spin.at(-1).clone().sub(spin.at(-2)).normalize()); const turning = new THREE.Group(); turning.add(arc, head); scene.add(turning);
  const marker = new THREE.Group(); marker.add(new THREE.Mesh(new THREE.CircleGeometry(0.075, 32), flat(0xf0b04e)), new THREE.Mesh(new THREE.RingGeometry(0.105, 0.13, 40), flat(0xffffff))); globe.add(marker);
  let ring = null, latitude = 45;
  function draw() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); renderer.render(scene, camera); }
  function set(lat) {
    latitude = lat; ring?.geometry.dispose(); ring?.removeFromParent(); ring = tube(Array.from({ length: 72 }, (_, i) => onGlobe(THREE, lat, i * 5, 1.006)), 0.0075, flat(0xf0b04e, 0.85), true); globe.add(ring);
    const at = onGlobe(THREE, lat, LON, 1.012); marker.position.copy(at); marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), at.clone().normalize());
    const tilt = lat * Math.PI / 180 * 0.55; globe.rotation.set(tilt, -Math.PI / 2 - LON * Math.PI / 180, 0); turning.rotation.x = tilt; draw();
  }
  new ResizeObserver(draw).observe(canvas); set(latitude);
  return { set };
}
