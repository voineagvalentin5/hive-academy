import * as THREE from 'three';
import {streamlineSet,relativeVorticity} from './streamline-model.mjs';
import {rotationDiagnostics} from './rotation-diagnostics.mjs';
import {filamentMesh} from './filament-renderer.mjs';
// Separate scientific context overlay. Static streamlines show direction geometry, not transport time.
export function flowFieldVisual(R,ll,small){
 const group=new THREE.Group();let mesh=null,field=null,grid=null,paths=0,mode='speed',showPaths=true,showField=true,textureMesh=null,worker=null,textureState='idle',showTexture=true,textureStats=null;
 const cold=new THREE.Color(0x237dba),mid=new THREE.Color(0x64cdd7),fast=new THREE.Color(0xffc76e),neg=new THREE.Color(0x548fe9),pos=new THREE.Color(0xea8f64),neutral=new THREE.Color(0x385771),col=new THREE.Color();
 function speedColor(v){return v<.45?col.copy(cold).lerp(mid,v/.45):col.copy(mid).lerp(fast,Math.min(1,(v-.45)/.75))}
 const rotationColor=new THREE.Color(0x7db2ff),strainColor=new THREE.Color(0xf5b66a);
 function diagnostic(g,lat,lon){return mode==='ow'?(rotationDiagnostics(g,lat,lon)?.ow??null):relativeVorticity(g,lat,lon)}
 function fieldColor(value){if(mode==='ow')return col.copy(neutral).lerp(value<0?rotationColor:strainColor,Math.min(1,Math.abs(value)/4e-10));if(mode==='vorticity')return col.copy(neutral).lerp(value<0?neg:pos,Math.min(1,Math.abs(value)/.00002));return speedColor(value)}
 function fieldAlpha(value){return mode==='ow'?.12+.55*Math.min(1,Math.abs(value)/4e-10):mode==='vorticity'?.15+.45*Math.min(1,Math.abs(value)/.00002):.10+.26*Math.min(1,value/1.2)}
 function clear(o){if(o){group.remove(o);o.geometry.dispose();o.material.dispose()}}
 const material=()=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,vertexShader:'attribute vec3 shade;attribute float opacity;varying vec3 c;varying float a;void main(){c=shade;a=opacity;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 c;varying float a;void main(){gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}'});
 function make(pos,colors,alpha,index){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('shade',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('opacity',new THREE.Float32BufferAttribute(alpha,1));g.setIndex(index);return new THREE.Mesh(g,material())}
 function install(g){
  grid=g;clear(mesh);clear(field);mesh=field=null;buildTexture(g);
  const global=g.periodic,hd=global&&g.dx<=.5,qd=global&&g.dx<=.25,lines=streamlineSet(g,{limit:qd?(small?1450:2900):global?(small?1450:2900):(small?420:1050),steps:qd?(small?60:84):hd?(small?54:76):global?(small?34:46):(small?24:40),stepKm:global?40:Math.max(5,Math.min(28,Math.min(g.dx,g.dy)*30))});paths=lines.length;
  mesh=filamentMesh(lines,ll,R,speedColor,{width:small?1.15:1.05,opacity:global?.72:.55});mesh.visible=showPaths;group.add(mesh);rebuildField();
 }
 function disposeTexture(){if(worker){worker.terminate();worker=null}if(textureMesh){group.remove(textureMesh);textureMesh.material.map.dispose();textureMesh.material.dispose();textureMesh.geometry.dispose();textureMesh=null}textureStats=null}
 function buildTexture(g){disposeTexture();textureState='pending';if(typeof Worker==='undefined'){textureState='unavailable';return}
 const hd=g.periodic&&g.dx<=.5,width=g.periodic?(hd?(small?768:1440):(small?512:1024)):(small?384:640),height=g.periodic?width/2:width;
 try{worker=new Worker(new URL('./lic-worker.mjs',import.meta.url),{type:'module'});const current=worker;worker.onmessage=e=>{if(worker!==current)return;current.terminate();worker=null;if(!e.data.ok){textureState='failed';return}
 const {tex,width,height,wet,mean}=e.data,texture=new THREE.DataTexture(tex,width,height,THREE.RGBAFormat);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=g.periodic?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
 const lonSpan=g.dx*(g.periodic?g.nx:g.nx-1),latSpan=g.dy*(g.ny-1),nx=Math.ceil(lonSpan/1.5),ny=Math.ceil(latSpan/1.5),pos=[],uv=[],idx=[];
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const x=i/nx,y=j/ny,v=ll(g.lat[0]+y*latSpan,g.lon[0]+x*lonSpan,R+.010);pos.push(v.x,v.y,v.z);uv.push(x,y);if(i<nx&&j<ny){const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,a+1,b,a+1,b+1,b)}}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);
 textureMesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:texture,transparent:true,opacity:g.periodic?.68:.28,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));textureMesh.renderOrder=2;textureMesh.visible=showTexture;group.add(textureMesh);textureState='ready';textureStats={width,height,wet,mean};
 document.dispatchEvent(new Event('ocean-flow-texture-ready'));
 };worker.onerror=()=>{if(worker===current){worker.terminate();worker=null;textureState='failed';document.dispatchEvent(new Event('ocean-flow-texture-ready'))}};
 worker.postMessage({grid:{nx:g.nx,ny:g.ny,dx:g.dx,dy:g.dy,periodic:g.periodic,lat0:g.lat[0],lon0:g.lon[0],u:g.arrays[0],v:g.arrays[1]},options:{width,height,steps:small?10:16}});
 }catch(e){textureState='failed'}
 }
 // Shared lattice vertices eliminate duplicated geometry on the half-degree mesh.
 function nativeField(g){const nx=g.nx+1,ny=g.ny,coords=new Float32Array(nx*ny*3),colors=coords.slice(),alpha=new Float32Array(nx*ny),valid=new Uint8Array(nx*ny),index=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i,src=j*g.nx+i%g.nx,la=g.lat[j],lo=i===g.nx?g.lon[0]+360:g.lon[i],p=ll(la,lo,R+.004);coords.set([p.x,p.y,p.z],k*3);if(!g.arrays.every(a=>Number.isFinite(a[src])))continue;
 const value=mode!=='speed'?diagnostic(g,la,lo):Math.hypot(g.arrays[0][src],g.arrays[1][src]);if(!Number.isFinite(value))continue;valid[k]=1;
 const c=fieldColor(value);colors.set([c.r,c.g,c.b],k*3);alpha[k]=fieldAlpha(value)}
 for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+nx;if(valid[a]&&valid[a+1]&&valid[b]&&valid[b+1])index.push(a,a+1,b,a+1,b+1,b)}
 return make(coords,colors,alpha,index)}
 function rebuildField(){clear(field);field=null;if(!grid||mode==='none')return;const g=grid;if(mode!=='ow'&&g.periodic&&g.dx<=.5&&g.nx<=1440&&g.ny<=641&&(!small||g.nx<=720)){field=nativeField(g);field.renderOrder=1;field.visible=showField;group.add(field);return}const coords=[],colors=[],alpha=[],index=[],stride=Math.max(1,Math.ceil(Math.max(g.nx,g.ny)/(small?720:360)));
  // Subdivide each supported grid tile; all four native corners of each sampled subcell must be valid.
  // For coarsened visual fields, verify intervening native samples to prevent crossing masked gaps.
  for(let j=0;j<g.ny-1;j+=stride)for(let i=0;i<(g.periodic?g.nx:g.nx-1);i+=stride){const j1=Math.min(j+stride,g.ny-1),i1=Math.min(i+stride,g.periodic?g.nx:g.nx-1),lat0=g.lat[j],lat1=g.lat[j1],lon0=g.lon[i],lon1=i1===g.nx?g.lon[0]+360:g.lon[i1];
   if(Math.max(Math.abs(lat0),Math.abs(lat1))>85)continue;let ok=true;
   for(let y=j;y<=j1&&ok;y++)for(let x=i;x<=i1;x++){const k=y*g.nx+(x%g.nx);if(!g.arrays.every(a=>Number.isFinite(a[k]))){ok=false;break}}
   if(!ok)continue;
   const q=[[lat0,lon0],[lat0,lon1],[lat1,lon0],[lat1,lon1]],values=q.map(([a,b])=>mode!=='speed'?diagnostic(g,a,b):(g.sample(a,b)?Math.hypot(...g.sample(a,b)):NaN));
   if(values.some(x=>!Number.isFinite(x)))continue;const start=coords.length/3,nu=Math.max(1,Math.ceil((lon1-lon0)/2)),nv=Math.max(1,Math.ceil((lat1-lat0)/2));
   for(let y=0;y<=nv;y++)for(let x=0;x<=nu;x++){const u=x/nu,v=y/nv,p=ll(lat0+(lat1-lat0)*v,lon0+(lon1-lon0)*u,R+.004),value=(1-v)*((1-u)*values[0]+u*values[1])+v*((1-u)*values[2]+u*values[3]),c=fieldColor(value);coords.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);alpha.push(fieldAlpha(value));
    if(y<nv&&x<nu){const a=start+y*(nu+1)+x,b=a+nu+1;index.push(a,a+1,b,a+1,b+1,b)}
   }
  }field=make(coords,colors,alpha,index);field.renderOrder=1;field.visible=showField;group.add(field);
 }
 return {group,install,animate(clock,enabled){if(mesh){mesh.material.uniforms.phase.value=clock*2.5;mesh.material.uniforms.motion.value=enabled?1:0}},setMode(v){if(v!==mode&&['none','speed','vorticity','ow'].includes(v)){mode=v;rebuildField()}},show(visible,streamlines=true,texture=true){group.visible=visible;showPaths=streamlines;showField=visible;showTexture=texture;if(mesh)mesh.visible=showPaths;if(field)field.visible=showField;if(textureMesh)textureMesh.visible=showTexture},stats:()=>({paths,filamentStyle:'screen-space-aa',filamentWidth:mesh?.material.uniforms.width.value??0,textureState,textureVisible:!!textureMesh?.visible&&group.visible,textureStats,streamlinesVisible:!!mesh?.visible&&group.visible,fieldVisible:!!field?.visible&&group.visible,field:mode,fieldTriangles:(field?.geometry.index.count||0)/3})};
}
