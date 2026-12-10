import * as THREE from 'three';
import {advect,makeGrid,EARTH_RADIUS} from './velocity-grid.mjs';
import {reliefColor} from './relief-data.mjs';

export function createDataGlobe(scene,R,ll,small){
 const n=small?550:1200, pos=new Float32Array(n*3),tails=new Float32Array(n*6),colors=new Float32Array(n*3),lineColors=new Float32Array(n*6);
 const geometry=new THREE.BufferGeometry(),lineGeo=new THREE.BufferGeometry();
 const attribute=(g,k,a)=>g.setAttribute(k,new THREE.BufferAttribute(a,3).setUsage(THREE.DynamicDrawUsage));
 attribute(geometry,'position',pos);attribute(geometry,'color',colors);attribute(lineGeo,'position',tails);attribute(lineGeo,'color',lineColors);
 const points=new THREE.Points(geometry,new THREE.PointsMaterial({vertexColors:true,size:small?2:2.5,sizeAttenuation:false,transparent:true,opacity:.95,depthWrite:false}));
 const lines=new THREE.LineSegments(lineGeo,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.72,depthWrite:false}));
 points.frustumCulled=lines.frustumCulled=false;points.renderOrder=5;lines.renderOrder=4;
 const group=new THREE.Group();group.add(lines,points);scene.add(group);group.visible=false;
 const cold=new THREE.Color(0x4cb5eb),fast=new THREE.Color(0xffc66e),color=new THREE.Color();
 let grid=null,particles=[],modelSeconds=0,terrain=null,terrainGrid=null,terrainOrigin='',origin='',exaggeration=100;
 function seed(){
  for(let i=0;i<100;i++){
   const p=grid.wet[Math.floor(Math.random()*grid.wet.length)],lat=p.lat+(Math.random()-.5)*grid.dy,lon=p.lon+(Math.random()-.5)*grid.dx;
   const v=grid.sample(lat,lon);if(v&&Math.abs(lat)<=85)return {lat,lon,speed:Math.hypot(...v),age:Math.random()*5*86400,tailLat:lat,tailLon:lon,tailAge:0};
  }
  return null;
 }
 function paint(){
  let count=0;
  for(const p of particles){
   if(!p)continue;
   const q=ll(p.lat,p.lon,R+.032),t=ll(p.tailLat,p.tailLon,R+.032),i=count*3,j=count*6;
   pos.set([q.x,q.y,q.z],i);tails.set([t.x,t.y,t.z,q.x,q.y,q.z],j);
   color.copy(cold).lerp(fast,Math.min(1,p.speed/1.2));
   colors.set([color.r,color.g,color.b],i);lineColors.set([color.r*.35,color.g*.35,color.b*.35,color.r,color.g,color.b],j);count++;
  }
  geometry.setDrawRange(0,count);lineGeo.setDrawRange(0,count*2);
  for(const g of [geometry,lineGeo])for(const a of Object.values(g.attributes))a.needsUpdate=true;
  return count;
 }
 function installVelocity(g,source){
  const previousGrid=grid,previousParticles=particles,previousOrigin=origin,previousSeconds=modelSeconds;
  grid=g;origin=source;modelSeconds=0;particles=Array.from({length:n},seed);
  if(!particles.some(Boolean)){grid=previousGrid;particles=previousParticles;origin=previousOrigin;modelSeconds=previousSeconds;throw Error('No valid four-corner wet interpolation cells found')}
  paint();return state();
 }
 function advance(seconds){
  if(!grid||!group.visible||!(seconds>0))return;
  const steps=Math.ceil(seconds/1800),dt=seconds/steps;
  for(let j=0;j<steps;j++)for(let i=0;i<particles.length;i++){
   let p=particles[i];if(!p){particles[i]=seed();continue}
   const q=advect(grid,p.lat,p.lon,dt);
   if(!q||p.age>15*86400){particles[i]=seed();continue}
   if(p.tailAge>=12*3600){p.tailLat=p.lat;p.tailLon=p.lon;p.tailAge=0}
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
   const c=reliefColor(valid?z:0).map(x=>x/255);color.setRGB(...c,THREE.SRGBColorSpace);rgb.push(color.r,color.g,color.b);
  }
  for(let j=0;j<g.ny-1;j++)for(let i=0;i<(g.periodic?g.nx:g.nx-1);i++){
   const a=j*g.nx+i,b=j*g.nx+(i+1)%g.nx,c=a+g.nx,d=b+g.nx;
   if([a,b,c,d].every(k=>Number.isFinite(arr[k])))indices.push(a,b,c,b,d,c);
  }
  if(!indices.length)throw Error('No complete relief grid cells');
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geom.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));geom.setIndex(indices);geom.computeVertexNormals();
  // ll orientation means winding is outward for increasing longitude and latitude.
  if(terrain){const prev=terrain.geometry;terrain.geometry=geom;prev.dispose()}else{terrain=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide}));terrain.visible=false;scene.add(terrain)}
 }
 function installTerrain(rows,source){
  const next=makeGrid(rows,['z']),previous=terrainGrid;terrainGrid=next;
  try{rebuildTerrain()}catch(e){terrainGrid=previous;throw e}
  terrainOrigin=source;return state();
 }
 function setExaggeration(value){if(!Number.isFinite(value)||value<1||value>150)return;exaggeration=value;rebuildTerrain()}
 function show(velocity,relief,tracers){group.visible=Boolean(velocity&&grid);points.visible=lines.visible=Boolean(tracers);if(terrain)terrain.visible=Boolean(relief&&terrainGrid)}
 function state(){return {loaded:!!grid,origin,time:grid?.time,depth:grid?.depth,nx:grid?.nx,ny:grid?.ny,wet:grid?.wet.length,active:particles.filter(Boolean).length,modelDays:modelSeconds/86400,terrainLoaded:!!terrain,terrainOrigin,terrainCells:terrain?.geometry.index.count/6||0,exaggeration}}
 return {installVelocity,installTerrain,setExaggeration,show,advance,state};
}
