import * as THREE from 'three';
import {advect,makeGrid,EARTH_RADIUS} from './velocity-grid.mjs';
import {reliefColor} from './relief-data.mjs';
import {flowFieldVisual} from './flow-field-visual.mjs';
import {localWindow} from './regional-window.mjs';
import {relativeVorticity,streamline} from './streamline-model.mjs';
import {rotationDiagnostics} from './rotation-diagnostics.mjs';
import {filamentMesh} from './filament-renderer.mjs';

export function createDataGlobe(scene,R,ll,small){
 const n=small?700:1600,trailSegments=6,pos=new Float32Array(n*3),tails=new Float32Array(n*trailSegments*6),colors=new Float32Array(n*3),lineColors=new Float32Array(n*trailSegments*6);
 const geometry=new THREE.BufferGeometry(),lineGeo=new THREE.BufferGeometry();
 const attribute=(g,k,a)=>g.setAttribute(k,new THREE.BufferAttribute(a,3).setUsage(THREE.DynamicDrawUsage));
 attribute(geometry,'position',pos);attribute(geometry,'color',colors);attribute(lineGeo,'position',tails);attribute(lineGeo,'color',lineColors);
 const dot=document.createElement('canvas');dot.width=dot.height=32;const ctx=dot.getContext('2d'),grad=ctx.createRadialGradient(16,16,0,16,16,16);grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.45,'rgba(255,255,255,.85)');grad.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,32,32);
 const points=new THREE.Points(geometry,new THREE.PointsMaterial({map:new THREE.CanvasTexture(dot),vertexColors:true,size:small?2.5:3,sizeAttenuation:false,transparent:true,opacity:.9,depthWrite:false}));
 const lines=new THREE.LineSegments(lineGeo,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.85,depthWrite:false}));
 points.frustumCulled=lines.frustumCulled=false;points.renderOrder=5;lines.renderOrder=4;
 const field=flowFieldVisual(R,ll,small);const group=new THREE.Group();group.add(field.group,lines,points);scene.add(group);group.visible=false;
 const cold=new THREE.Color(0x4cb5eb),fast=new THREE.Color(0xffc66e),color=new THREE.Color(),head=new THREE.Vector3(),tail=new THREE.Vector3();
 let probePath=null,probeLengthKm=0,probeCount=0,activeCount=0;
 let timeline=null,timelineSeconds=0,grid=null,particles=[],modelSeconds=0,terrain=null,terrainGrid=null,terrainOrigin='',origin='',exaggeration=100;
 function clearProbe(){
  if(probePath){group.remove(probePath);probePath.geometry.dispose();probePath.material.dispose();probePath=null}
  probeLengthKm=0;probeCount=0;
 }
 function inspect(lat,lon){
  clearProbe();const q=probe(lat,lon);if(!q)return null;
  const path=streamline(grid,lat,lon,{steps:96,stepKm:Math.min(30,Math.max(5,grid.dx*35))});
  probeCount=path.length;
  if(path.length>=2){
   const amber=new THREE.Color(0xffe2a2);
   probePath=filamentMesh([path],ll,R,()=>amber,{width:3.2,opacity:1});
   probePath.renderOrder=6;group.add(probePath);
   for(let i=1;i<path.length;i++){
    const a=ll(path[i-1].lat,path[i-1].lon,1),b=ll(path[i].lat,path[i].lon,1);
    probeLengthKm+=a.angleTo(b)*EARTH_RADIUS/1000;
   }
  }
  return {...q,pathKm:probeLengthKm,pathSamples:probeCount};
 }
 function seed(){
  for(let i=0;i<100;i++){
   const p=grid.wet[Math.floor(Math.random()*grid.wet.length)],lat=p.lat+(Math.random()-.5)*grid.dy,lon=p.lon+(Math.random()-.5)*grid.dx;
   const v=grid.sample(lat,lon);if(v&&Math.abs(lat)<=85)return {lat,lon,speed:Math.hypot(...v),age:Math.random()*5*86400,history:[],tailAge:0};
  }
  return null;
 }
 function paint(){
  let count=0,segments=0;
  for(const p of particles){
   if(!p)continue;
   const q=ll(p.lat,p.lon,R+.032),i=count*3;
   pos[i]=q.x;pos[i+1]=q.y;pos[i+2]=q.z;color.copy(cold).lerp(fast,Math.min(1,p.speed/1.2));colors[i]=color.r;colors[i+1]=color.g;colors[i+2]=color.b;
   head.copy(q);
   for(let j=p.history.length-1;j>=0;j--){const h=p.history[j];tail.copy(ll(h.lat,h.lon,R+.032));const k=segments*6,f=(j+1)/(p.history.length+1),g=(j+2)/(p.history.length+1);
    tails[k]=tail.x;tails[k+1]=tail.y;tails[k+2]=tail.z;tails[k+3]=head.x;tails[k+4]=head.y;tails[k+5]=head.z;const a=f*.8,b=Math.min(1,g);lineColors[k]=color.r*a;lineColors[k+1]=color.g*a;lineColors[k+2]=color.b*a;lineColors[k+3]=color.r*b;lineColors[k+4]=color.g*b;lineColors[k+5]=color.b*b;head.copy(tail);segments++;
   }count++;
  }
  geometry.setDrawRange(0,count);lineGeo.setDrawRange(0,segments*2);
  for(const g of [geometry,lineGeo])for(const a of Object.values(g.attributes))a.needsUpdate=true;
  activeCount=count;return count;
 }
 function installVelocity(g,source){
  const previousGrid=grid,previousParticles=particles,previousOrigin=origin,previousSeconds=modelSeconds;
  grid=g;origin=source;modelSeconds=0;particles=Array.from({length:n},seed);
  if(!particles.some(Boolean)){grid=previousGrid;particles=previousParticles;origin=previousOrigin;modelSeconds=previousSeconds;throw Error('No valid four-corner wet interpolation cells found')}
  clearProbe();field.install(grid);timeline=null;timelineSeconds=0;paint();return state();
 }
 function installTimeline(series,source){installVelocity(series.frame(0),source);timeline=series;timelineSeconds=0;return state()}
 function seekTimeline(seconds,transport=false){if(!timeline)throw Error('Historical timeline not loaded');const next=timeline.frame(seconds);
 if(transport&&seconds>timelineSeconds){let time=timelineSeconds;while(time<seconds){const dt=Math.min(900,seconds-time);for(let i=0;i<particles.length;i++){const p=particles[i];if(!p)continue;const q=timeline.advect(p.lat,p.lon,time,dt);if(!q){particles[i]=null;continue}if(!p.history.length||p.tailAge>=7200){p.history.push({lat:p.lat,lon:p.lon});if(p.history.length>trailSegments)p.history.shift();p.tailAge=0}Object.assign(p,q);p.tailAge+=dt}time+=dt}}else{grid=next;particles=Array.from({length:n},seed)}
 clearProbe();grid=next;timelineSeconds=seconds;modelSeconds=seconds;field.install(grid);paint();return state()
 }
 function advance(seconds){
  if(timeline||!grid||!group.visible||!(seconds>0))return;
  const steps=Math.ceil(seconds/1800),dt=seconds/steps;
  for(let j=0;j<steps;j++)for(let i=0;i<particles.length;i++){
   let p=particles[i];if(!p){particles[i]=seed();continue}
   const q=advect(grid,p.lat,p.lon,dt);
   if(!q||p.age>15*86400){particles[i]=seed();continue}
   if(!p.history.length||p.tailAge>=2*3600){p.history.push({lat:p.lat,lon:p.lon});if(p.history.length>trailSegments)p.history.shift();p.tailAge=0}
   Object.assign(p,q);p.age+=dt;p.tailAge+=dt;
  }
  modelSeconds+=seconds;paint();
 }
 function rebuildTerrain(){
  if(!terrainGrid)return;
  const g=terrainGrid,arr=g.arrays[0],positions=[],rgb=[],indices=[];
  for(let j=0;j<g.ny;j++)for(let i=0;i<g.nx;i++){
   const z=arr[j*g.nx+i],valid=Number.isFinite(z),r=R*(1+(valid?z:0)*exaggeration/EARTH_RADIUS);
   const p=ll(g.lat[j],g.lon[i],r);positions.push(p.x,p.y,p.z);
   const c=reliefColor(valid?z:0).map(x=>x/255);color.setRGB(...c,THREE.SRGBColorSpace);
   // Subtle contour modulation is derived from source elevation, not procedural seabed detail.
   if(valid&&z<0){const t=Math.abs(z/1000-Math.round(z/1000));color.multiplyScalar(.84+.16*Math.min(1,t/.09))}
   rgb.push(color.r,color.g,color.b);
  }
  for(let j=0;j<g.ny-1;j++)for(let i=0;i<(g.periodic?g.nx:g.nx-1);i++){
   const a=j*g.nx+i,b=j*g.nx+(i+1)%g.nx,c=a+g.nx,d=b+g.nx;
   if([a,b,c,d].every(k=>Number.isFinite(arr[k])))indices.push(a,b,c,b,d,c);
  }
  if(!indices.length)throw Error('No complete relief grid cells');
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geom.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));geom.setIndex(indices);geom.computeVertexNormals();
  // ll orientation means winding is outward for increasing longitude and latitude.
  if(terrain){const prev=terrain.geometry;terrain.geometry=geom;prev.dispose()}else{terrain=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0,side:THREE.DoubleSide}));terrain.visible=false;scene.add(terrain)}
 }
 function installTerrain(rows,source){
  const next=makeGrid(rows,['z']),previous=terrainGrid;terrainGrid=next;
  try{rebuildTerrain()}catch(e){terrainGrid=previous;throw e}
  terrainOrigin=source;return state();
 }
 function setExaggeration(value){if(!Number.isFinite(value)||value<1||value>150)return;exaggeration=value;rebuildTerrain()}
 function show(velocity,relief,tracers,streamlines=true,fieldMode='speed',texture=true){group.visible=Boolean(velocity&&grid);field.setMode(fieldMode);field.show(Boolean(velocity&&grid&&!relief),streamlines,texture);points.visible=lines.visible=Boolean(tracers);if(probePath)probePath.visible=Boolean(velocity&&grid&&!relief);if(terrain)terrain.visible=Boolean(relief&&terrainGrid)}
 function state(){return {loaded:!!grid,timeline:!!timeline,timelineSeconds,timelineDuration:timeline?.duration??0,...field.stats(),probeLengthKm,probeCount,origin,time:grid?.time,depth:grid?.depth,nx:grid?.nx,ny:grid?.ny,dx:grid?.dx,source:grid?.provenance?.source,wet:grid?.wet.length,active:activeCount,modelDays:modelSeconds/86400,terrainLoaded:!!terrain,terrainOrigin,terrainCells:terrain?.geometry.index.count/6||0,exaggeration}}
 function probe(lat,lon){const v=grid?.sample(lat,lon);if(!v)return null;return {lat,lon,u:v[0],v:v[1],speed:Math.hypot(...v),bearing:(Math.atan2(v[0],v[1])*180/Math.PI+360)%360,vorticity:relativeVorticity(grid,lat,lon),rotation:rotationDiagnostics(grid,lat,lon)}}
 function bounds(){if(!grid)return null;return {lat:(grid.lat[0]+grid.lat.at(-1))/2,lon:(grid.lon[0]+grid.lon.at(-1))/2,span:Math.max(grid.lat.at(-1)-grid.lat[0],grid.periodic?360:grid.lon.at(-1)-grid.lon[0])}}
 return {windowAt:(lat,lon)=>localWindow(grid,lat,lon),installVelocity,installTimeline,seekTimeline,installTerrain,setExaggeration,show,advance,state,bounds,probe,inspect,clearProbe,animate:(clock,enabled)=>field.animate(clock,enabled)};
}
