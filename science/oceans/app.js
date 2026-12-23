/* Hive Academy · ocean currents.
   A Blue Marble globe with simplified current paths and moving dots for direction.
   Paths are hand-drawn sketches, not survey data. Wording is in the HTML.
   Three.js r187 is the MIT build in /tour/vendor/. The surface map is the NASA Blue Marble
   already vendored for the atmosphere lesson. */

import * as THREE from 'three';
import { ribbonTracer } from './flow-model.mjs';
import { createDataGlobe } from './data-globe.mjs';
import { createEarthVisual } from './globe-visual.mjs';
import {zones,pressure} from './depth-model.mjs';

const R = 1.4;
// Atlas state follows the Cellular Atlas pattern: selection, isolation, layer visibility and spacing.
const hiddenCurrents = new Set();
const atlas = { depthZone:'all', exchange:true, layer: 'surface', isolate: false, spacing: 0, pace: 1, paused: false, labels: false, tracers: true, relief: true, clouds: true, streamlines:true, texture:true, fieldMode:'speed', cutaway: false, mode:'schematic', terrain:false, velocityReady:false, terrainReady:false, defaultVelocityPending:true };
const D = Math.PI / 180;
const COLORS = { warm: 0xff8a3d, cold: 0x57b3ff, deep: 0xa78bfa };
// Widths are visual weights, not measured widths.
const WIDTHS = {gulf:.048,drift:.055,labrador:.037,canary:.048,brazil:.035,benguela:.047,agulhas:.044,acc:.073,humboldt:.052,equatorial:.065,kuroshio:.044,california:.048,eac:.040,conveyor:.042};
const REGIONS = {world:[18,-35,5.05],atlantic:[20,-35,4.2],pacific:[10,175,4.6],indian:[-15,80,4.4],southern:[-60,20,4.5],historical:[35,-55,1.77]};

// Each current: one or more parts, waypoints as [lat, lon] in flow order. view = [lat, lon, camera distance].
const CURRENTS = [
  { id: 'gulf', view: [32, -62, 3.9], parts: [{ kind: 'warm', pts: [[23, -84], [26, -80], [31, -79], [36, -75], [40, -69], [43, -60], [46, -48]] }] },
  { id: 'drift', view: [52, -20, 3.9], parts: [{ kind: 'warm', pts: [[46, -48], [49, -37], [53, -26], [57, -16], [62, -7], [68, 2]] }] },
  { id: 'labrador', view: [52, -52, 3.9], parts: [{ kind: 'cold', pts: [[64, -62], [58, -58], [52, -54], [46, -51], [42, -53]] }] },
  { id: 'canary', view: [28, -20, 3.9], parts: [{ kind: 'cold', pts: [[44, -13], [38, -13], [31, -16], [24, -18], [17, -22]] }] },
  { id: 'brazil', view: [-22, -38, 3.9], parts: [{ kind: 'warm', pts: [[-7, -34], [-14, -37], [-22, -41], [-30, -48], [-37, -54]] }] },
  { id: 'benguela', view: [-24, 4, 3.9], parts: [{ kind: 'cold', pts: [[-36, 17], [-30, 14], [-23, 11], [-15, 7], [-9, 2]] }] },
  { id: 'agulhas', view: [-26, 36, 3.9], parts: [{ kind: 'warm', pts: [[-15, 41], [-22, 37], [-29, 32], [-34, 26], [-38, 20]] }] },
  { id: 'acc', view: [-50, 30, 4.6], parts: [{ kind: 'cold', closed: true, pts: [[-56, 0], [-59, 30], [-57, 60], [-60, 90], [-57, 120], [-61, 150], [-59, 180], [-61, -150], [-58, -120], [-57, -90], [-59, -60], [-56, -30]] }] },
  { id: 'humboldt', view: [-24, -88, 3.9], parts: [{ kind: 'cold', pts: [[-44, -76], [-36, -74], [-28, -72], [-18, -73], [-9, -80], [-3, -84]] }] },
  { id: 'equatorial', view: [12, 170, 4.6], parts: [{ kind: 'warm', pts: [[10, -110], [11, -135], [11, -160], [11, -185], [11, -210], [12, -230], [13, -238]] }] },
  { id: 'kuroshio', view: [28, 135, 3.9], parts: [{ kind: 'warm', pts: [[14, 125], [20, 124], [26, 128], [31, 133], [35, 139], [37, 145], [38, 152]] }] },
  { id: 'california', view: [36, -128, 3.9], parts: [{ kind: 'cold', pts: [[50, -130], [44, -128], [38, -125], [32, -120], [26, -114]] }] },
  { id: 'eac', view: [-30, 160, 3.9], parts: [{ kind: 'warm', pts: [[-16, 150], [-22, 154], [-28, 154], [-34, 152], [-40, 150]] }] },
  {"id":"atlantic-nec","view":[15,-38,4.4],"parts":[{"kind":"warm","pts":[[15,-22],[15,-32],[14,-43],[14,-53],[15,-61]]}]},
  {"id":"atlantic-sec","view":[-8,-18,4.5],"parts":[{"kind":"warm","pts":[[-10,4],[-9,-6],[-8,-17],[-8,-28],[-8,-34]]}]},
  {"id":"south-atlantic","view":[-39,-20,4.5],"parts":[{"kind":"cold","pts":[[-40,-52],[-41,-40],[-40,-25],[-39,-10],[-38,5],[-36,15]]}]},
  {"id":"north-pacific","view":[40,-170,4.7],"parts":[{"kind":"warm","pts":[[38,152],[39,167],[40,180],[42,195],[44,210],[46,225]]}]},
  {"id":"pacific-sec","view":[-9,-150,5],"parts":[{"kind":"warm","pts":[[-7,-86],[-8,-110],[-9,-137],[-10,-160],[-10,-185],[-12,-201],[-14,-205]]}]},
  {"id":"south-pacific","view":[-43,-150,5],"parts":[{"kind":"cold","pts":[[-44,177],[-44,195],[-43,215],[-42,240],[-41,260],[-42,280]]}]},
  {"id":"indian-sec","view":[-14,75,4.6],"parts":[{"kind":"warm","pts":[[-13,113],[-14,99],[-15,82],[-15,65],[-16,52]]}]},
  {"id":"south-indian","view":[-40,70,4.8],"parts":[{"kind":"cold","pts":[[-40,28],[-41,42],[-40,60],[-40,78],[-39,95],[-38,111]]}]},
  {"id":"west-australian","view":[-26,106,4.2],"parts":[{"kind":"cold","pts":[[-36,112],[-30,108],[-24,106],[-18,105],[-15,101]]}]},
  { id: 'conveyor', hidden: true, view: [8, -10, 5.2], parts: [
    { kind: 'deep', pts: [[62, -36], [48, -38], [30, -40], [8, -34], [-18, -24], [-40, -8], [-56, 12]] },
    { kind: 'deep', pts: [[-56, 12], [-60, 70], [-58, 120], [-58, 170], [-50, -170], [-30, -150], [-5, -140], [30, -150]] },
    { kind: 'warm', pts: [[30, -150], [15, -190], [-3, -232], [-12, -262], [-25, -290], [-35, -320], [-37, -345], [-30, -368], [-10, -378], [8, -390], [22, -405], [38, -412], [55, -396]] },
  ] },
];

const ORDER = [...document.querySelectorAll('.lesson[data-current]')].map((n) => n.dataset.current);
const $ = (id) => document.getElementById(id);
const card = $('card');
const boot = $('boot');
const fallback = $('fallback');
const statsEl = $('stats');
const stepEl = $('step');
const chipsEl = $('chips');
const labelsEl = $('labels');
const canvas = $('scene');
const globeEl = canvas.closest('.globe');
const slots = {
  kicker: card.querySelector('[data-slot="kicker"]'),
  title: $('card-title'),
  blurb: card.querySelector('[data-slot="blurb"]'),
  facts: card.querySelector('[data-slot="facts"]'),
};
const overview = { kicker: slots.kicker.textContent, title: slots.title.textContent, blurb: slots.blurb.textContent };
let current = null;
let reduce = motionPref();
let sceneApi = null;
const stats = { calls: 0, triangles: 0 };
$('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');

function motionPref() {
  try {
    const v = localStorage.getItem('hive-academy-oceans-motion');
    if (v === 'reduce') return true;
    if (v === 'full') return false;
  } catch (e) { /* private mode */ }
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function persistMotion(on) {
  try { localStorage.setItem('hive-academy-oceans-motion', on ? 'reduce' : 'full'); } catch (e) { /* ignore */ }
}
function fail(message) {
  atlas.defaultVelocityPending=false;
  atlas.mode='schematic';
  syncAtlas();
  document.body.classList.remove('has-webgl');
  document.body.classList.add('no-webgl');
  boot.hidden = false;
  boot.textContent = message + ' The text lesson below describes every current.';
  fallback.open = true;
  statsEl.textContent = '3D view off. Draw calls: 0. Triangles: 0.';
}
function lesson(id) { return document.querySelector(`.lesson[data-current="${id}"]`); }

function showCard(id) {
  if (!id) {
    slots.kicker.textContent = overview.kicker;
    slots.title.textContent = overview.title;
    slots.blurb.hidden = false;
    slots.blurb.textContent = overview.blurb;
    slots.facts.hidden = true;
    slots.facts.replaceChildren();
    card.removeAttribute('data-current');
    return;
  }
  const section = lesson(id);
  const kind = section.dataset.kind;
  slots.kicker.textContent = kind === 'deep' ? 'Deep current' : kind === 'warm' ? 'Warm current' : 'Cold current';
  slots.title.textContent = section.querySelector('h3').textContent;
  slots.blurb.hidden = true;
  const rows = [['Where', '.where'], ['Water', '.water'], ['Fact', '.fact']];
  slots.facts.replaceChildren();
  for (const [label, sel] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = section.querySelector(sel).textContent.replace(/^Approximate\.\s*/, '').replace(/^Water:\s*/, '');
    slots.facts.append(dt, dd);
  }
  slots.facts.hidden = false;
  card.dataset.current = id;
}

function buildChips() {
  for (const id of ORDER) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.current = id;
    btn.dataset.kind = lesson(id).dataset.kind;
    btn.setAttribute('aria-pressed', 'false');
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.setAttribute('aria-hidden', 'true');
    btn.append(sw, document.createTextNode(lesson(id).querySelector('h3').textContent));
    btn.addEventListener('click', () => select(id, { camera: true }));
    const row=document.createElement('div');row.className='ocean-part-row';
    const check=document.createElement('input');check.type='checkbox';check.checked=true;check.dataset.currentVisibility=id;
    check.setAttribute('aria-label','Show '+lesson(id).querySelector('h3').textContent);
    check.addEventListener('change',()=>{
      if(check.checked)hiddenCurrents.delete(id);else hiddenCurrents.add(id);
      if(!check.checked&&current===id){atlas.isolate=false;select(null,{camera:false});}
      else{syncAtlas();sceneApi?.highlight(current);}
    });
    row.append(check,btn);chipsEl.append(row);
  }
}

function select(id, opts = {}) {
  if (id && !ORDER.includes(id)) id = null;
  current = id;
  if(id) hiddenCurrents.delete(id);
  if(id){atlas.defaultVelocityPending=false;atlas.mode='schematic';document.dispatchEvent(new Event('ocean-timeline-pause'))}
  if (id === 'conveyor' && atlas.layer === 'surface') atlas.layer = 'all';
  if (id && id !== 'conveyor' && atlas.layer === 'deep') atlas.layer = 'all';
  syncAtlas();
  showCard(id);
  chipsEl.querySelectorAll('.chip').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.current === id ? 'true' : 'false');
  });
  const i = ORDER.indexOf(id);
  stepEl.textContent = id ? `Current ${i + 1} of ${ORDER.length}` : 'Overview';
  if (sceneApi) {
    sceneApi.highlight(id);
    if (opts.camera !== false) sceneApi.frame(id);
  }
  if (opts.hash !== false) {
    const url = location.pathname + location.search + (id ? `#${id}` : '');
    if (location.pathname + location.search + location.hash !== url) history.replaceState(null, '', url);
  }
}
function step(dir) {
  const i = ORDER.indexOf(current);
  const n = ORDER.length;
  const j = i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n;
  select(ORDER[j], { camera: true });
}
function currentFromHash() {
  let id; try { id = decodeURIComponent(location.hash.replace(/^#/, '')); } catch { return null; }
  return ORDER.includes(id) ? id : null;
}

// lat/lon to a point on a sphere. Matches three.js SphereGeometry's UVs, so the Blue Marble map lines up.
function ll(lat, lon, r) {
  const la = lat * D, lo = lon * D;
  return new THREE.Vector3(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo));
}
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

let lastProbe=null;
function showProbe(q){lastProbe=q;$('probe-local').disabled=!q;$('probe-dive').hidden=true;$('probe-coordinate').textContent=q?q.lat.toFixed(3)+'°, '+q.lon.toFixed(3)+'°':'Tap a data-covered ocean point';$('probe-speed').textContent=q?q.speed.toFixed(3)+' m/s':'—';$('probe-vector').textContent=q?q.u.toFixed(3)+' E / '+q.v.toFixed(3)+' N m/s':'—';$('probe-bearing').textContent=q&&q.speed>.001?q.bearing.toFixed(1)+'°':'—';$('probe-vorticity').textContent=q&&q.vorticity!==null?q.vorticity.toExponential(2)+' s⁻¹':'—';const rot=q?.rotation;for(const [id,key,unit] of [['probe-strain','strain','s⁻¹'],['probe-divergence','divergence','s⁻¹'],['probe-ow','ow','s⁻²'],['probe-swirl','swirl','s⁻¹']]){const el=$(id);if(el)el.textContent=rot?rot[key].toExponential(2)+' '+unit:'—'}const regime=$('probe-regime');if(regime)regime.textContent=rot?(rot.ow<0?'Rotation dominated':rot.ow>0?'Strain dominated':'Balanced'):'—';const trace=$('probe-trace');if(trace)trace.textContent=q?(q.pathSamples>=2?Math.round(q.pathKm)+' km · '+q.pathSamples+' samples':'No resolvable streamline'):'—';}
function linkProbe(q,s){const res=Math.round(s.dx*100)/100;if(!s.source?.includes('HYCOM')||![.2,.25,.5,1].includes(res)||Math.abs(q.lat)>80)return;const t=Date.parse(s.time),start=Date.UTC(2015,0,2);if(!Number.isFinite(t)||t<start||t>start+172800000||(res!==1&&t!==start))return;const a=$('probe-dive');a.href='./immersive-ocean.html?'+new URLSearchParams({lat:String(q.lat),lon:String(q.lon),time:new Date(t).toISOString(),resolution:String(res)});a.hidden=false;}
function syncAtlas() {
  document.querySelectorAll('[data-current-visibility]').forEach(c=>{c.checked=!hiddenCurrents.has(c.dataset.currentVisibility);c.disabled=atlas.mode==='velocity';});
  $('atlas-cutaway').setAttribute('aria-pressed',String(atlas.cutaway));
  document.querySelectorAll('[data-ocean-layer]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.oceanLayer === atlas.layer)));
  $('atlas-isolate').setAttribute('aria-pressed', String(atlas.isolate));
  $('atlas-isolate').disabled = !current;
  $('atlas-spacing').disabled = atlas.layer === 'surface';
  $('atlas-spacing').value = String(atlas.spacing);
  $('atlas-spacing-out').textContent = atlas.spacing + '%';
  const depthTools=$('depth-inspection');if(depthTools){depthTools.hidden=atlas.mode==='velocity'||atlas.layer==='surface';const selected=atlas.depthZone==='all'?null:zones[Number(atlas.depthZone)];$('depth-zone-select').value=atlas.depthZone;$('depth-zone-readout').textContent=selected?selected.name+' · '+selected.a.toLocaleString()+'–'+selected.b.toLocaleString()+' m · '+pressure(selected.a).toFixed(1)+'–'+pressure(selected.b).toFixed(1)+' MPa (reference)':'All five reference ocean zones · 0–11,000 m';$('depth-exchange').setAttribute('aria-pressed',String(atlas.exchange));}
  const data=atlas.mode==='velocity';
  const velocityChrome=data||atlas.defaultVelocityPending;
  $('flow-inspector').hidden=!data;$('atlas-streamlines').disabled=!data;$('atlas-texture').disabled=!data;$('atlas-focus-field').disabled=!data;$('atlas-field').disabled=!data;$('vorticity-legend').hidden=!data||atlas.fieldMode!=='vorticity';const owLegend=$('ow-legend');if(owLegend)owLegend.hidden=!data||atlas.fieldMode!=='ow'||atlas.terrain;
  $('data-mode').setAttribute('aria-pressed',String(velocityChrome));
  $('data-mode').disabled=!atlas.velocityReady;
  $('schematic-mode').setAttribute('aria-pressed',String(!velocityChrome));
  $('atlas-terrain').setAttribute('aria-pressed',String(atlas.terrain&&atlas.layer==='surface'));
  $('atlas-terrain').disabled=!atlas.terrainReady||atlas.layer!=='surface';
  $('terrain-exaggeration').disabled=!atlas.terrainReady;
  $('data-legend').hidden=!velocityChrome;
  $('schematic-legend').hidden=velocityChrome;
  $('data-clock').hidden=!data;
  $('globe-scale').textContent=data||atlas.defaultVelocityPending?(atlas.timeline?'Historical evolving velocity · m/s':'Frozen velocity field · speed in m/s'):atlas.terrain&&atlas.layer==='surface'?'Source relief · exaggerated height':'Schematic paths · direction only';
  $('atlas-status').textContent = data ? (atlas.timeline?'Historical timeline · time-dependent particle integration':'Frozen velocity snapshot · numerical particle advection') : atlas.defaultVelocityPending ? 'Loading historical velocity field…' : atlas.layer === 'surface' ? 'Surface circulation · opaque Earth' : atlas.cutaway ? 'Hemisphere cutaway · illustrative radial layers' : 'Subsurface X-ray · radial depth exaggerated';
}
// Feathered surface-following bands instead of floating cylindrical pipes.
function bandGeometry(curve,width,segments,closed) {
  const pos=[],uv=[],indices=[],lanes=8;
  const center=new THREE.Vector3(),tangent=new THREE.Vector3(),normal=new THREE.Vector3(),side=new THREE.Vector3(),p=new THREE.Vector3();
  for(let i=0;i<=segments;i++){
    const u=i/segments;
    curve.getPointAt(u,center); curve.getTangentAt(u,tangent);
    normal.copy(center).normalize(); side.crossVectors(normal,tangent).normalize();
    const taper=closed?1:.48+.52*Math.pow(Math.sin(Math.PI*u),.45);
    const variation=1+.14*Math.sin(u*Math.PI*6)+.07*Math.sin(u*Math.PI*14);
    for(let j=0;j<=lanes;j++){
      const v=j/lanes;
      p.copy(center).addScaledVector(side,(v-.5)*2*width*taper*variation).setLength(center.length()+.002);
      pos.push(p.x,p.y,p.z); uv.push(u,v);
      if(i<segments&&j<lanes){const a=i*(lanes+1)+j,b=a+lanes+1;indices.push(a,b,a+1,a+1,b,b+1)}
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
  return g;
}
function init3D() {
  const small = Math.min(window.innerWidth, window.innerHeight) < 760;
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: !small, alpha: true,
    powerPreference: small ? 'low-power' : 'high-performance',
    failIfMajorPerformanceCaveat: false,
  });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled=true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  const home = { lat: 18, lon: -35, radius: 5.05 };
  const view = { ...home };
  const target = { ...home };

  scene.add(new THREE.AmbientLight(0xc8d0dc, 0.55));
  const sun = new THREE.DirectionalLight(0xfff4e4, 2.0);
  scene.add(sun);

  const cutPlane=new THREE.Plane(new THREE.Vector3(1,0,0),0);
  const earthVisual=createEarthVisual(R,small,()=>poke());
  const {globe,clouds,rim}=earthVisual;
  scene.add(globe,clouds,rim);
  const dataGlobe=createDataGlobe(scene,R,ll,small);
  const starPos = [];
  const count = small ? 65 : 110;
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(12 + Math.random() * 4);
    starPos.push(v.x, v.y, v.z);
  }
  scene.add(new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)),
    new THREE.PointsMaterial({ color: 0xd9d3c6, size: 1.0, sizeAttenuation: false, depthWrite: false, transparent: true, opacity: 0.32 }),
  ));

  const dot = dotTexture();
  const hitMeshes = [];
  const flows = [];
  const up = new THREE.Vector3(0, 1, 0);
  // An illustrative radial offset, not bathymetry or a literal transparent ocean.
  const depthShell = new THREE.Mesh(new THREE.SphereGeometry(R * .88, 48, 32),
    new THREE.MeshBasicMaterial({color:0x587eaa,wireframe:true,transparent:true,opacity:.075,depthWrite:false}));
  depthShell.visible = false;
  scene.add(depthShell);
  // Ocean depth is exaggerated nonlinearly so thin upper layers remain legible.
  // This cross-section is a reference ruler, not a bathymetric section or global water shell.
  const radiusAtDepth=z=>1-(.23+.29*atlas.spacing/100)*Math.sqrt(z/11000);
  const depthScale=()=>radiusAtDepth(3000);
  const zoneGroup=new THREE.Group();scene.add(zoneGroup);
  const axisZ=new THREE.Vector3(0,0,1);
  const zoneMeshes=zones.map(z=>{
    const geo=new THREE.RingGeometry(.5,1,128,1);
    const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:z.color,transparent:true,opacity:.26,depthWrite:false,side:THREE.DoubleSide}));
    mesh.renderOrder=1;zoneGroup.add(mesh);return mesh;
  });
  function updateZones(){
    zoneGroup.visible=atlas.mode==='schematic'&&atlas.cutaway&&atlas.layer!=='surface';
    for(let i=0;i<zones.length;i++){
      const mesh=zoneMeshes[i],z=zones[i],outer=R*radiusAtDepth(z.a),inner=R*radiusAtDepth(z.b);
      // Rebuild only when the depth spacing changes, never per frame.
      if(mesh.userData.spacing!==atlas.spacing){mesh.geometry.dispose();mesh.geometry=new THREE.RingGeometry(inner,outer,128,1);mesh.userData.spacing=atlas.spacing}
      mesh.visible=atlas.depthZone==='all'||atlas.depthZone===String(i);
      mesh.material.opacity=atlas.depthZone==='all'?.29:.65;
    }
  }
  // Schematic vertical exchange markers, not actual localized upwelling measurements.
  const exchange = new THREE.Group();scene.add(exchange);
  const links=[{lat:30,lon:-150,rising:true,color:0x72caff},{lat:62,lon:-36,rising:false,color:0xa78bfa}].map(d=>{
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(6),3));
    const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:d.color,transparent:true,opacity:.9,depthWrite:false}));
    line.frustumCulled=false;line.renderOrder=3;exchange.add(line);
    const arrow=new THREE.Mesh(new THREE.ConeGeometry(.021,.06,8),new THREE.MeshBasicMaterial({color:d.color,transparent:true,opacity:.9,depthWrite:false}));
    arrow.renderOrder=4;exchange.add(arrow);return {...d,line,arrow};
  });
  function updateExchange(t=0){
    for(const d of links){
      const inner=ll(d.lat,d.lon,(R+.02)*depthScale()),outer=ll(d.lat,d.lon,R+.02);
      const a=d.rising?inner:outer,b=d.rising?outer:inner;
      const attr=d.line.geometry.attributes.position;attr.setXYZ(0,a.x,a.y,a.z);attr.setXYZ(1,b.x,b.y,b.z);attr.needsUpdate=true;
      d.arrow.position.copy(a).lerp(b,.12+.76*((t*.35)%1));d.arrow.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
    }
  }

  for (const cur of CURRENTS) {
    const group = new THREE.Group();
    group.userData.id = cur.id;
    group.visible = !cur.hidden;
    for (const part of cur.parts) {
      const layerGroup = new THREE.Group();
      layerGroup.userData.deep = part.kind === 'deep';
      group.add(layerGroup);
      const raw = part.pts.map(([la, lo]) => ll(la, lo, R + 0.02));
      const spine = new THREE.CatmullRomCurve3(raw, !!part.closed, 'centripetal');
      const samples = spine.getPoints(part.closed ? 240 : 160).map((p) => p.setLength(R + 0.02));
      if(part.closed) samples.pop(); // CatmullRom closes the curve itself; avoid duplicate endpoints.
      const curve = new THREE.CatmullRomCurve3(samples, !!part.closed, 'centripetal');
      const color = COLORS[part.kind];

      const tubeMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, samples.length, 0.0025, 4, !!part.closed), tubeMat);
      tube.renderOrder = 2;
      layerGroup.add(tube);
      // Animated stream ribbons use longitudinal and cross-stream UV.
      // Direction only; the phase rate is intentionally not a measured velocity.
      const streamMat = new THREE.ShaderMaterial({
        uniforms: { tint: {value:new THREE.Color(color)}, phase:{value:0}, alpha:{value:.65}, closed:{value:part.closed?1:0} },
        transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.NormalBlending,
        vertexShader:'varying vec2 flowUV; void main(){flowUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader:`
          varying vec2 flowUV;
          uniform vec3 tint;
          uniform float phase,alpha,closed;
          const float TAU=6.28318530718;
          // Illustrative, periodic advected texture, not a hydrodynamic solution.
          void main(){
            float u=flowUV.x,v=flowUV.y;
            float y=2.*v-1.;
            float edge=pow(max(0.,1.-y*y),1.6);
            float ends=mix(smoothstep(0.,.045,u)*smoothstep(0.,.045,1.-u),1.,closed);
            // The lane profile matches the classroom tracer's faster central flow.
            float speed=1.-.28*y*y;
            float x=u-phase/12.*speed;
            // Integer longitudinal harmonics avoid a seam in closed currents.
            float bend=.055*sin(TAU*(3.*x+.7*v))+.023*sin(TAU*(7.*x-1.3*v));
            float w=v+bend;
            float broad=.5+.5*sin(TAU*(2.*x+2.3*w)+.8*sin(TAU*(5.*x-w)));
            float filament=pow(.5+.5*cos(TAU*(9.*w+.18*sin(TAU*4.*x))),4.);
            float streak=.5+.5*sin(TAU*(11.*x+3.*w)+1.1*sin(TAU*(3.*x-2.*w)));
            float detail=pow(.5+.5*cos(TAU*(23.*x+7.*w)),5.);
            float flowPattern=.38*broad+.38*filament*(.35+.65*streak)+.10*detail;
            float core=exp(-3.5*y*y);
            vec3 color=mix(tint*.65,tint,.35+.65*broad);
            color=mix(color,vec3(1.),.24*filament*streak+.11*detail);
            gl_FragColor=vec4(color,alpha*edge*ends*(.26+.30*core+.65*flowPattern));
            #include <colorspace_fragment>
          }`
      });
      const ribbon = new THREE.Mesh(bandGeometry(curve,(WIDTHS[cur.id] || .04)*1.24, small ? 120 : 200, !!part.closed), streamMat);
      ribbon.renderOrder = 2;
      layerGroup.add(ribbon);

      const hit = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.05, 4, !!part.closed), new THREE.MeshBasicMaterial({ visible: false }));
      hit.userData.id = cur.id;
      layerGroup.add(hit);
      hitMeshes.push(hit);

      const arrows = part.closed ? [0.08, 0.41, 0.74] : [0.45,0.84];
      const coneMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false });
      for (const t of arrows) {
        const p = curve.getPointAt(t);
        const tan = curve.getTangentAt(t).normalize();
        const normal=p.clone().normalize(),side=new THREE.Vector3().crossVectors(normal,tan).normalize();
        // Surface-hugging directional chevron, not a floating cone.
        const pts2=[[-.018,-.024],[.022,0],[-.018,.024],[-.007,0]].map(([x,y])=>p.clone().addScaledVector(tan,x).addScaledVector(side,y).setLength(R+.031));
        const geo2=new THREE.BufferGeometry().setFromPoints(pts2);geo2.setIndex([0,1,3,1,2,3]);
        const cone = new THREE.Mesh(geo2,coneMat);coneMat.side=THREE.DoubleSide;
        cone.renderOrder = 3;
        layerGroup.add(cone);
      }

      const n = part.closed ? (small?130:240) : (small?56:100);
      const attr = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      const trailAttr=new THREE.BufferAttribute(new Float32Array(n*6),3).setUsage(THREE.DynamicDrawUsage);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', attr);
      const dotMat = new THREE.PointsMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45), map: dot, size: small ? 2.3 : 2.8, sizeAttenuation: false, transparent: true, opacity: 1, depthWrite: false });
      const pts = new THREE.Points(geo, dotMat);
      pts.renderOrder = 4;
      pts.frustumCulled = false;
      layerGroup.add(pts);
      const trailGeo=new THREE.BufferGeometry();trailGeo.setAttribute('position',trailAttr);
      const trailMat=new THREE.LineBasicMaterial({color,transparent:true,opacity:.45,depthWrite:false});
      const trails=new THREE.LineSegments(trailGeo,trailMat);trails.renderOrder=3;trails.frustumCulled=false;layerGroup.add(trails);
      const lookup=curve.getSpacedPoints(256);
      const sides=lookup.map((p,i)=>new THREE.Vector3().crossVectors(p,lookup[Math.min(256,i+1)].clone().sub(lookup[Math.max(0,i-1)])).normalize());
      flows.push({ curve, lookup, sides, n, attr, trailAttr, trails, trailMat, pts, closed:!!part.closed, width:(WIDTHS[cur.id]||.04)*1.24, speed: part.closed ? 0.018 : cur.id === 'conveyor' ? 0.03 : 0.07, phase: Math.random(), group, layerGroup, streamMat, tubeMat, coneMat, dotMat, id: cur.id });
    }
    scene.add(group);
    cur.group = group;
  }

  const tags = new Map();
  for (const id of ORDER) {
    const el = document.createElement('span');
    el.className = 'tag';
    el.dataset.for = id;
    el.hidden = true;
    el.textContent = lesson(id).querySelector('h3').textContent;
    labelsEl.append(el);
    tags.set(id, el);
  }

  const probeMarker=new THREE.Mesh(new THREE.SphereGeometry(.0035,12,8),new THREE.MeshBasicMaterial({color:0xffe2a2,depthTest:true}));probeMarker.visible=false;probeMarker.renderOrder=6;scene.add(probeMarker);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  let clock = 0;

  const sampleP=new THREE.Vector3(),sampleSide=new THREE.Vector3(),tailP=new THREE.Vector3();
  function sampleLane(f,u,lane,out){
    const q=Math.max(0,Math.min(1,u))*256,i=Math.floor(q),j=Math.min(256,i+1);
    const taper=f.closed?1:.48+.52*Math.pow(Math.sin(Math.PI*u),.45);
    const variation=1+.14*Math.sin(u*Math.PI*6)+.07*Math.sin(u*Math.PI*14);
    sampleSide.copy(f.sides[i]).lerp(f.sides[j],q-i).normalize();
    out.copy(f.lookup[i]).lerp(f.lookup[j],q-i).addScaledVector(sampleSide,lane*f.width*taper*variation).setLength(R+.027);
  }
  function placeFlows(t) {
    if(exchange.visible)updateExchange(t);
    for (const f of flows) {
      if (!f.group.visible || !f.layerGroup.visible) continue;
      f.streamMat.uniforms.phase.value = t * f.speed * 12;
      if(!atlas.tracers)continue;
      for (let i = 0; i < f.n; i++) {
        const q=ribbonTracer(i,f.n,t+f.phase,f.speed);
        sampleLane(f,q.u,q.lane,sampleP);
        const back=f.closed?(q.u-.018+1)%1:Math.max(0,q.u-.018);
        sampleLane(f,back,q.lane,tailP);
        f.attr.setXYZ(i,sampleP.x,sampleP.y,sampleP.z);
        f.trailAttr.setXYZ(i*2,tailP.x,tailP.y,tailP.z);
        f.trailAttr.setXYZ(i*2+1,sampleP.x,sampleP.y,sampleP.z);
      }
      f.attr.needsUpdate=true;f.trailAttr.needsUpdate=true;
    }
  }
  function applyCamera() {
    const portrait=Math.max(1,1/Math.max(.55,camera.aspect));
    const distance=atlas.mode==='velocity'&&view.radius<3?R+(view.radius-R)*portrait:view.radius*portrait;
    camera.position.copy(ll(view.lat, view.lon, distance));
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    cutPlane.normal.copy(camera.position).normalize().negate();
    zoneGroup.quaternion.setFromUnitVectors(axisZ,cutPlane.normal);
    sun.position.copy(camera.position).normalize().multiplyScalar(3).add(new THREE.Vector3(-2.2, 2.6, 1));earthVisual.updateLight(sun.position);
  }
  function placeLabel() {
    const w = globeEl.clientWidth, h = globeEl.clientHeight;
    for (const [id, el] of tags) {
      if (id !== current && !atlas.labels) { el.hidden = true; continue; }
      const cur = CURRENTS.find((c) => c.id === id);
      const mid = cur.parts[0].pts[Math.floor(cur.parts[0].pts.length / 2)];
      tmp.copy(ll(mid[0], mid[1], (R + 0.02) * (cur.parts[0].kind === 'deep' ? depthScale() : 1)));
      const facing = tmp.clone().normalize().dot(camera.position.clone().normalize()) > (id === current ? .18 : .58);
      tmp.project(camera);
      el.hidden = !facing || !cur.group.visible || Math.abs(tmp.x)>.94 || Math.abs(tmp.y)>.92;
      el.classList.toggle('is-on',id===current);
      const x = Math.min(w - 12, Math.max(12, (tmp.x * 0.5 + 0.5) * w));
      const y = Math.min(h - 16, Math.max(24, (-tmp.y * 0.5 + 0.5) * h));
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -150%)`;
    }
  }
  function render() {
    probeMarker.visible=Boolean(atlas.mode==='velocity'&&!atlas.terrain&&lastProbe);
    applyCamera();
    renderer.render(scene, camera);
    placeLabel();
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    const text = `Draw calls: ${stats.calls}. Triangles: ${stats.triangles}.`;
    if (statsEl.textContent !== text) statsEl.textContent = text;
  }
  function resize() {
    const w = globeEl.clientWidth || 800;
    const hgt = globeEl.clientHeight || 480;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small || w < 760 ? 1.5 : 1.75));
    renderer.setSize(w, hgt, false);
    camera.aspect = w / Math.max(1, hgt);
    camera.updateProjectionMatrix();
  }
  let running = false, last = 0;
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    const k = reduce ? 1 : 1 - Math.exp(-dt * 5.5);
    let dLon = target.lon - view.lon;
    dLon = Math.atan2(Math.sin(dLon * D), Math.cos(dLon * D)) / D;
    view.radius += (target.radius - view.radius) * k;
    view.lon += dLon * k;
    view.lat += (target.lat - view.lat) * k;
    const settled = Math.abs(target.radius - view.radius) < 0.01 && Math.abs(dLon) < 0.1 && Math.abs(target.lat - view.lat) < 0.1;
    if (!reduce && !atlas.paused) clock += dt * atlas.pace;
    if(atlas.mode==='velocity'){
      dataGlobe.animate(clock,!reduce&&!atlas.paused);
      if(!atlas.timeline&&!reduce&&!atlas.paused&&atlas.tracers)dataGlobe.advance(dt*86400*atlas.pace);
      const v=dataGlobe.state(),label=v.timeline?new Date(v.time).toISOString().slice(0,16).replace('T',' ')+' UTC · '+v.active+' tracked particles':v.modelDays.toFixed(2)+' simulated days · '+v.active+' active tracers';
      if($('data-clock').textContent!==label)$('data-clock').textContent=label;
    }else placeFlows(clock);
    render();
    if (((reduce || atlas.paused) && settled) || document.hidden) { running = false; return; }
    requestAnimationFrame(loop);
  }
  function poke() {
    if (!running) { running = true; last = 0; requestAnimationFrame(loop); }
  }
  sceneApi = {
    highlight(id) {
      const data=atlas.mode==='velocity';
      const xray = atlas.layer !== 'surface'&&!data;
      const terrain=atlas.terrain&&atlas.layer==='surface'&&atlas.terrainReady;
      earthVisual.setMode({xray,cutaway:atlas.cutaway,terrain,reflections:atlas.relief,showClouds:atlas.clouds,plane:cutPlane});
      dataGlobe.show(data,terrain,atlas.tracers,atlas.streamlines,atlas.fieldMode,atlas.texture);
      globe.renderOrder=0;
      depthShell.visible = xray&&!atlas.cutaway;
      updateZones();
      depthShell.scale.setScalar(depthScale() / .88);
      exchange.visible=atlas.exchange&&!data&&atlas.layer==='all' && !hiddenCurrents.has('conveyor') && (!atlas.isolate || !id || id==='conveyor');
      updateExchange();
      for (const cur of CURRENTS) {
        const layerOK = atlas.layer === 'surface' ? cur.id !== 'conveyor' : atlas.layer === 'deep' ? cur.id === 'conveyor' : true;
        cur.group.visible = !data && !hiddenCurrents.has(cur.id) && layerOK && (!atlas.isolate || !id || cur.id === id);
      }
      for (const f of flows) {
        const deep = f.layerGroup.userData.deep;
        f.layerGroup.visible = atlas.layer === 'all' || (atlas.layer === 'deep' ? deep : !deep);
        f.layerGroup.scale.setScalar(deep ? depthScale() : 1);
        const dim = !!id && f.id !== id;
        f.streamMat.uniforms.alpha.value = dim ? .09 : .92;
        f.tubeMat.opacity = dim ? .015 : id ? .16 : .07;
        f.coneMat.opacity = dim ? 0.08 : id ? .80 : .56;
        f.dotMat.opacity = dim ? .045 : .72;
        f.trailMat.opacity=dim?.025:.46;f.pts.visible=atlas.tracers;f.trails.visible=atlas.tracers;
      }
      poke();
    },
    installVelocity(grid,origin,focus=false,series=null){
      const state=series?dataGlobe.installTimeline(series,origin):dataGlobe.installVelocity(grid,origin);atlas.timeline=!!series;document.dispatchEvent(new Event('ocean-timeline-cleared'));atlas.velocityReady=true;atlas.defaultVelocityPending=false;probeMarker.visible=false;showProbe(null);
      atlas.mode='velocity';atlas.layer='surface';atlas.cutaway=false;atlas.isolate=false;atlas.tracers=true;select(null,{camera:false});if(focus){atlas.terrain=false;syncAtlas();this.highlight(null);if(focus==='world')this.region('world');else this.focusField()}
      $('atlas-cutaway').setAttribute('aria-pressed','false');$('atlas-tracers').setAttribute('aria-pressed','true');return state;
    },
    installTimeline(series,origin){return this.installVelocity(series.frame(0),origin,'world',series)},
    seekTimeline(seconds,transport){if(!atlas.timeline)throw Error('Historical timeline not loaded');const state=dataGlobe.seekTimeline(seconds,transport);probeMarker.visible=false;showProbe(null);atlas.mode='velocity';atlas.layer='surface';atlas.terrain=false;atlas.cutaway=false;atlas.isolate=false;syncAtlas();this.highlight(null);poke();return state},
    restoreStation(lat,lon){const q=dataGlobe.inspect(lat,lon);if(!q)throw Error('Saved station is outside the valid source field');showProbe(q);probeMarker.position.copy(ll(q.lat,q.lon,R+.038));linkProbe(q,dataGlobe.state());target.lat=Math.max(-80,Math.min(80,lat));target.lon=lon;target.radius=2.25;if(reduce)Object.assign(view,target);poke();return q;},
    localDetail(){if(!lastProbe)return;const q=lastProbe,g=dataGlobe.windowAt(q.lat,q.lon),old=dataGlobe.state();this.installVelocity(g,old.origin+' · native geographic window',true);const p=dataGlobe.inspect(q.lat,q.lon);showProbe(p);probeMarker.visible=!!p;if(p){probeMarker.position.copy(ll(p.lat,p.lon,R+.038));linkProbe(p,dataGlobe.state());}poke();},
    installTerrain(rows,origin){
      const state=dataGlobe.installTerrain(rows,origin);atlas.terrainReady=true;atlas.terrain=true;atlas.layer='surface';atlas.cutaway=false;atlas.isolate=false;select(null,{camera:false});
      $('atlas-cutaway').setAttribute('aria-pressed','false');return state;
    },
    terrainScale(value){dataGlobe.setExaggeration(value);poke();},
    frame(id) {
      const cur = CURRENTS.find((c) => c.id === id);
      const v = cur ? cur.view : [home.lat, home.lon, home.radius];
      target.lat = v[0]; target.lon = v[1]; target.radius = v[2];
      if (reduce) Object.assign(view, { lat: v[0], lon: v[1], radius: v[2] });
      poke();
    },
    region(key) {
      const v=REGIONS[key];if(!v)return;
      target.lat=v[0];target.lon=v[1];target.radius=v[2];if(reduce)Object.assign(view,target);poke();
    },
    focusField(){const b=dataGlobe.bounds();if(!b)return;if(b.span>=359){this.region('world');return}target.lat=Math.max(-78,Math.min(78,b.lat));target.lon=b.lon;target.radius=Math.max(1.77,Math.min(5.05,1.4+1.8*Math.sin(Math.min(90,b.span/2)*D)));if(reduce)Object.assign(view,target);poke()},
    refresh(){poke();},
    zoom(factor) {
      target.radius = Math.min(8, Math.max(1.77, target.radius * factor));
      view.radius = target.radius;
      poke();
    },
    drag(dx, dy) {
      const scale = 0.0055 * (view.radius / 4) * (180 / Math.PI) * 0.8;
      target.lon -= dx * scale;
      target.lat = Math.max(-78, Math.min(78, target.lat + dy * scale));
      view.lon = target.lon;
      view.lat = target.lat;
      poke();
    },
    pick(x, y) {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((x - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((y - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const globeHit = raycaster.intersectObject(globe, false)[0];
      if(atlas.mode==='velocity'){if(!globeHit||atlas.terrain)return;const p=globeHit.point.clone().normalize();const lat=Math.asin(p.y)/D,lon=Math.atan2(-p.z,p.x)/D,q=dataGlobe.inspect(lat,lon);showProbe(q);probeMarker.visible=!!q;if(q){probeMarker.position.copy(ll(lat,lon,R+.038));linkProbe(q,dataGlobe.state());}poke();return;}
      const maxD = atlas.layer === 'surface' && globeHit ? globeHit.distance + 0.05 : Infinity;
      const hits = raycaster.intersectObjects(hitMeshes.filter((m) => m.parent.visible && m.parent.parent.visible), false).filter((h) => h.distance < maxD && h.point.dot(camera.position) > 0);
      if (hits.length) select(hits[0].object.userData.id, { camera: false });
    },
  };
  const pointers = new Map();
  let pinch = null, drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false };
    pinch = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinch && d > 0) sceneApi.zoom(pinch / d);
      pinch = d;
      if (drag) drag.moved = true;
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (dx * dx + dy * dy > 16) drag.moved = true;
    sceneApi.drag(dx, dy);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size===1) {const p=[...pointers.values()][0];drag={x:p.x,y:p.y,moved:true};}
    if (e.type === 'pointerup' && pointers.size === 0 && drag && !drag.moved) sceneApi.pick(e.clientX, e.clientY);
    if (pointers.size === 0) drag = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); sceneApi.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; fail('The 3D view stopped.'); });
  new ResizeObserver(() => { resize(); poke(); }).observe(globeEl);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); });
  document.addEventListener('ocean-flow-texture-ready',()=>poke());
  resize();
  placeFlows(0);
  sceneApi.highlight(null);
  poke();
  window.__oceanStats = () => ({ calls: stats.calls, triangles: stats.triangles, current, reduce, layer:atlas.layer, depthZone:atlas.depthZone, exchange:atlas.exchange, paused:atlas.paused, pace:atlas.pace, labels:atlas.labels, bands:flows.length,clouds:clouds.visible,visual:'cinematic-earth-v1',assetsReady:earthVisual.assetsReady(),camera:{lat:view.lat,lon:view.lon,radius:view.radius},dataMode:atlas.mode,terrainMode:atlas.terrain&&atlas.layer==='surface',data:dataGlobe.state(), tracers:atlas.tracers?flows.filter(f=>f.group.visible&&f.layerGroup.visible).reduce((n,f)=>n+f.n,0):0 });
}

function ignoreKey(el) {
  if (!el || !el.tagName) return false;
  const t = el.tagName;
  return t === 'A' || t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || t === 'SUMMARY' || el.isContentEditable;
}
buildChips();
document.querySelectorAll('[data-ocean-layer]').forEach(b => b.addEventListener('click', () => {
  document.dispatchEvent(new Event('ocean-timeline-pause'));atlas.defaultVelocityPending=false;atlas.mode='schematic';
  atlas.layer = b.dataset.oceanLayer;
  if ((atlas.layer === 'deep' && current !== 'conveyor') || (atlas.layer === 'surface' && current === 'conveyor')) select(null, {camera:false});
  syncAtlas(); sceneApi?.highlight(current);
}));
$('atlas-isolate').addEventListener('click', () => {atlas.isolate = !atlas.isolate;syncAtlas();sceneApi?.highlight(current);});
$('atlas-all').addEventListener('click', () => {document.dispatchEvent(new Event('ocean-timeline-pause'));hiddenCurrents.clear();atlas.defaultVelocityPending=false;atlas.mode='schematic';atlas.isolate = false;atlas.layer = 'all';atlas.spacing = 0;select(null,{camera:true});});
$('atlas-spacing').addEventListener('input', e => {atlas.spacing = Number(e.target.value);syncAtlas();sceneApi?.highlight(current);});
$('depth-zone-select')?.addEventListener('change',e=>{atlas.depthZone=e.target.value;atlas.cutaway=true;syncAtlas();sceneApi?.highlight(current)});
$('depth-exchange')?.addEventListener('click',()=>{atlas.exchange=!atlas.exchange;syncAtlas();sceneApi?.highlight(current)});
syncAtlas();
document.addEventListener('ocean-velocity-ready',e=>{
  try{if(!sceneApi)throw Error('WebGL globe unavailable');e.detail.accept(sceneApi.installVelocity(e.detail.grid,e.detail.origin,e.detail.focus))}
  catch(err){e.detail.reject(err)}
});
document.addEventListener('ocean-timeline-ready',e=>{try{if(!sceneApi)throw Error('WebGL globe unavailable');e.detail.accept(sceneApi.installTimeline(e.detail.series,e.detail.origin))}catch(err){e.detail.reject(err)}});
document.addEventListener('ocean-timeline-seek',e=>{try{if(!sceneApi)throw Error('WebGL globe unavailable');e.detail.accept(sceneApi.seekTimeline(e.detail.seconds,e.detail.transport))}catch(err){e.detail.reject(err)}});
document.addEventListener('ocean-station-restore',e=>{try{if(!sceneApi)throw Error('WebGL globe unavailable');e.detail.accept(sceneApi.restoreStation(e.detail.lat,e.detail.lon))}catch(err){e.detail.reject(err)}});
$('probe-dive')?.addEventListener('click',()=>document.dispatchEvent(new Event('ocean-timeline-pause')));
document.addEventListener('ocean-default-velocity-failed',()=>{atlas.defaultVelocityPending=false;if(!atlas.velocityReady){atlas.mode='schematic';syncAtlas();$('velocity-status').textContent=$('velocity-status').textContent||'Bundled historical snapshot unavailable. Schematic circulation is active.'}});
document.addEventListener('ocean-relief-ready',e=>{
  try{if(!sceneApi)throw Error('WebGL globe unavailable');e.detail.accept(sceneApi.installTerrain(e.detail.rows,e.detail.origin))}
  catch(err){e.detail.reject(err)}
});
$('data-mode').addEventListener('click',()=>{if(!atlas.velocityReady)return;atlas.mode='velocity';atlas.layer='surface';atlas.cutaway=false;atlas.isolate=false;select(null,{camera:false});$('atlas-cutaway').setAttribute('aria-pressed','false')});
$('schematic-mode').addEventListener('click',()=>{document.dispatchEvent(new Event('ocean-timeline-pause'));atlas.defaultVelocityPending=false;atlas.mode='schematic';select(null,{camera:false})});
$('atlas-terrain').addEventListener('click',()=>{atlas.terrain=!atlas.terrain;syncAtlas();sceneApi?.highlight(current)});
$('terrain-exaggeration').addEventListener('input',e=>{const v=Number(e.target.value);$('terrain-exaggeration-out').textContent=v+'×';sceneApi?.terrainScale(v)});
$('atlas-cutaway')?.addEventListener('click',()=>{document.dispatchEvent(new Event('ocean-timeline-pause'));atlas.defaultVelocityPending=false;atlas.mode='schematic';atlas.cutaway=!atlas.cutaway;if(atlas.cutaway&&atlas.layer==='surface')atlas.layer='all';syncAtlas();$('atlas-cutaway').setAttribute('aria-pressed',String(atlas.cutaway));sceneApi?.highlight(current)});
$('atlas-shine')?.addEventListener('click',()=>{atlas.relief=!atlas.relief;$('atlas-shine').setAttribute('aria-pressed',String(atlas.relief));sceneApi?.highlight(current)});
$('atlas-clouds')?.addEventListener('click',()=>{atlas.clouds=!atlas.clouds;$('atlas-clouds').setAttribute('aria-pressed',String(atlas.clouds));sceneApi?.highlight(current)});
$('probe-local')?.addEventListener('click',()=>{try{sceneApi?.localDetail()}catch(e){$('velocity-status').textContent='Regional detail unavailable: '+e.message}});
$('atlas-focus-field')?.addEventListener('click',()=>sceneApi?.focusField());
$('atlas-texture')?.addEventListener('click',()=>{atlas.texture=!atlas.texture;$('atlas-texture').setAttribute('aria-pressed',String(atlas.texture));sceneApi?.highlight(current)});
$('atlas-streamlines')?.addEventListener('click',()=>{atlas.streamlines=!atlas.streamlines;$('atlas-streamlines').setAttribute('aria-pressed',String(atlas.streamlines));sceneApi?.highlight(current)});
$('atlas-field')?.addEventListener('change',e=>{atlas.fieldMode=e.target.value;syncAtlas();sceneApi?.highlight(current)});
$('atlas-tracers')?.addEventListener('click',()=>{atlas.tracers=!atlas.tracers;$('atlas-tracers').setAttribute('aria-pressed',String(atlas.tracers));sceneApi?.highlight(current)});
document.querySelectorAll('[data-ocean-region]').forEach(b=>b.addEventListener('click',()=>{atlas.isolate=false;select(null,{camera:false});sceneApi?.region(b.dataset.oceanRegion);}));
$('atlas-pace')?.addEventListener('input',e=>{atlas.pace=Number(e.target.value);$('atlas-pace-out').textContent=atlas.pace.toFixed(1)+'×';sceneApi?.refresh()});
$('atlas-pause')?.addEventListener('click',()=>{atlas.paused=!atlas.paused;if(atlas.paused)document.dispatchEvent(new Event('ocean-timeline-pause'));$('atlas-pause').setAttribute('aria-pressed',String(atlas.paused));$('atlas-pause').textContent=atlas.paused?'Resume flow':'Pause flow';sceneApi?.refresh()});
$('atlas-labels')?.addEventListener('click',()=>{atlas.labels=!atlas.labels;$('atlas-labels').setAttribute('aria-pressed',String(atlas.labels));sceneApi?.refresh()});
$('next').addEventListener('click', () => step(1));
$('prev').addEventListener('click', () => step(-1));
$('zoom-in').addEventListener('click', () => sceneApi && sceneApi.zoom(0.82));
$('zoom-out').addEventListener('click', () => sceneApi && sceneApi.zoom(1.22));
$('reset').addEventListener('click', () => sceneApi && sceneApi.frame(current));
$('motion').addEventListener('click', () => {
  reduce = !reduce;
  $('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');
  persistMotion(reduce);
  if (sceneApi) sceneApi.frame(current);
});
window.addEventListener('keydown', (e) => {
  if (e.target?.closest('button') || ignoreKey(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
  else if (e.key === 'Escape') select(null, { camera: true });
  else if (e.key >= '1' && e.key <= '9') select(ORDER[Number(e.key) - 1], { camera: true });
  else if ((e.key === '+' || e.key === '=') && sceneApi) sceneApi.zoom(0.82);
  else if ((e.key === '-' || e.key === '_') && sceneApi) sceneApi.zoom(1.22);
});
window.addEventListener('hashchange', () => {
  const id = currentFromHash();
  if (id !== current) select(id, { hash: false, camera: true });
});
if (new URLSearchParams(location.search).get('nowebgl') === '1') fail('The 3D view is turned off in this browser.');
else {
  try {
    init3D();
    document.body.classList.add('has-webgl');
    boot.hidden = true;
    fallback.open = false;
    const hashed = currentFromHash();
    if (hashed) select(hashed, { camera: true, hash: false });
  } catch (err) {
    console.error(err);
    fail('The 3D view did not start.');
  }
}
