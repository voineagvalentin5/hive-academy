import * as THREE from 'three';
import {attachXRHands} from '/learning/xr-hands.js';
// A single shared state drives terrain, tracer colors, elevation and velocity glyphs.
export function unifiedView(canvas,onSelect){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x101b29);
 const camera=new THREE.PerspectiveCamera(48,1,.03,100),root=new THREE.Group();scene.add(root);
 scene.add(new THREE.HemisphereLight(0xdceeff,0x354055,2));const lamp=new THREE.DirectionalLight(0xffe3b3,2);lamp.position.set(-4,8,5);scene.add(lamp);
 const cube=new THREE.BoxGeometry(1,1,1),mat=new THREE.MeshStandardMaterial({roughness:.8}),surfaceMat=new THREE.MeshStandardMaterial({roughness:.5,transparent:true,opacity:.85});
 const dummy=new THREE.Object3D(),color=new THREE.Color(),ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
 let terrain=null,water=null,arrows=null,marker=null,grid=null,state=null,wet=[],selected=-1,field='temperature',yaw=.65,pitch=.72,distance=12,drag=null,session=null;
 function disposeMeshes(){for(const o of [terrain,water,arrows,marker])if(o){root.remove(o);if(o!==terrain&&o!==water){o.geometry.dispose();o.material.dispose()}if(o===terrain||o===water)o.dispose()}}
 function orbit(){camera.position.set(distance*Math.cos(pitch)*Math.sin(yaw),distance*Math.sin(pitch),distance*Math.cos(pitch)*Math.cos(yaw));camera.lookAt(0,-.6,0)}
 function resize(){if(session)return;const w=canvas.clientWidth||700,h=canvas.clientHeight||420;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();orbit()}
 function render(){if(!session){resize();renderer.render(scene,camera)}}
 function position(c){return [(c.i+.5-grid.nx/2)*8/grid.nx,-(c.j+.5-grid.ny/2)*5.5/grid.ny]}
 function setGrid(g){
  disposeMeshes();grid=g;state=null;wet=g.cells.map((c,i)=>c.wet?i:-1).filter(i=>i>=0);
  terrain=new THREE.InstancedMesh(cube,mat,g.cells.length);water=new THREE.InstancedMesh(cube,surfaceMat,wet.length);
  terrain.frustumCulled=water.frustumCulled=false;root.add(terrain,water);
  const a=new Float32Array(wet.length*18),geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.BufferAttribute(a,3).setUsage(THREE.DynamicDrawUsage));arrows=new THREE.LineSegments(geom,new THREE.LineBasicMaterial({color:0xdff5ff}));arrows.frustumCulled=false;root.add(arrows);
  marker=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0xffd58c,wireframe:true,depthTest:false}));root.add(marker);marker.visible=false;
  const dx=8/g.nx,dz=5.5/g.ny;
  for(let i=0;i<g.cells.length;i++){const c=g.cells[i],[x,z]=position(c),y=c.wet?-c.H/2200:c.known?.12:-.03;
   dummy.position.set(x,y-.12,z);dummy.scale.set(dx*.98,.24,dz*.98);dummy.updateMatrix();terrain.setMatrixAt(i,dummy.matrix);
   terrain.setColorAt(i,color.set(c.wet?0x46596a:c.known?0x887956:0x242631))}
  terrain.instanceMatrix.needsUpdate=true;terrain.instanceColor.needsUpdate=true;
 }
 function update(d,f,sel){
  if(!grid)return;state=d;field=f;selected=sel;const dx=8/grid.nx,dz=5.5/grid.ny,a=arrows.geometry.attributes.position;
  const max=Math.max(.02,d.peakSpeed),etaScale=30;
  for(let k=0;k<wet.length;k++){const i=wet[k],c=grid.cells[i],[x,z]=position(c),y=d.eta[i]*etaScale/2200;
   let v=f==='temperature'?(d.T[i]+2)/32:f==='salinity'?(d.S[i]-32)/6:f==='density'?(d.rho[i]-1021)/9:f==='speed'?Math.hypot(d.ux[i],d.uy[i])/max:.5+d.eta[i]/(2*Math.max(.02,d.maxEta));
   color.setRGB(.06+.75*Math.max(0,Math.min(1,v)),.20+.25*Math.max(0,Math.min(1,v)),.66-.45*Math.max(0,Math.min(1,v)));
   dummy.position.set(x,y-.025,z);dummy.scale.set(dx*.95,.05,dz*.95);dummy.updateMatrix();water.setMatrixAt(k,dummy.matrix);water.setColorAt(k,color);
   const u=d.ux[i],w=-d.uy[i],speed=Math.hypot(u,w),len=Math.min(dx,dz)*.8*Math.sqrt(speed/max),ax=speed?u/speed*len:0,az=speed?w/speed*len:0,Y=y+.06,X=x+ax,Z=z+az;
   a.setXYZ(k*6,x,Y,z);a.setXYZ(k*6+1,X,Y,Z);a.setXYZ(k*6+2,X,Y,Z);a.setXYZ(k*6+3,X-ax*.35-az*.25,Y,Z-az*.35+ax*.25);a.setXYZ(k*6+4,X,Y,Z);a.setXYZ(k*6+5,X-ax*.35+az*.25,Y,Z-az*.35-ax*.25);
  }
  water.instanceMatrix.needsUpdate=true;water.instanceColor.needsUpdate=true;water.computeBoundingSphere();a.needsUpdate=true;
  water.visible=f!=='depth';arrows.visible=f!=='depth';
  marker.visible=grid.cells[sel]?.wet||false;if(marker.visible){const [x,z]=position(grid.cells[sel]);marker.position.set(x,f==='depth'?-grid.cells[sel].H/2200+.04:d.eta[sel]*etaScale/2200+.04,z);marker.scale.set(dx,.10,dz)}
  render();
 }
 canvas.addEventListener('pointerdown',e=>{if(session)return;drag={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag||session)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;if(drag.moved){yaw-=dx*.007;pitch=Math.max(.15,Math.min(1.45,pitch+dy*.006));drag.x=e.clientX;drag.y=e.clientY;render()}});
 canvas.addEventListener('pointerup',e=>{if(drag&&!drag.moved&&water){const r=canvas.getBoundingClientRect();pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);ray.setFromCamera(pointer,camera);const hit=ray.intersectObject(field==='depth'?terrain:water)[0];if(hit)onSelect(field==='depth'?hit.instanceId:wet[hit.instanceId])}drag=null});
 for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>drag=null);
 canvas.addEventListener('wheel',e=>{e.preventDefault();distance=Math.max(6,Math.min(23,distance+e.deltaY*.01));render()},{passive:false});
 const observer=new ResizeObserver(render);observer.observe(canvas);
 for(let i=0;i<2;i++){const controller=renderer.xr.getController(i);controller.addEventListener('select',()=>{if(session&&wet.length)onSelect(wet[(wet.indexOf(selected)+1)%wet.length])});scene.add(controller)}
 // Quest controllers: grip grabs the tabletop (both grips resize and turn it), the stick turns it and moves it nearer or farther, B resets the view
 attachXRHands(THREE,renderer,scene,camera,{});
 async function enterXR(){
  if(session){await session.end();return false}
  const next=await navigator.xr.requestSession('immersive-vr');session=next;
  root.scale.setScalar(.24);root.position.set(0,-.65,-2.4);camera.position.set(0,0,0);camera.rotation.set(0,0,0);
  next.addEventListener('end',()=>{session=null;root.scale.setScalar(1);root.position.set(0,0,0);renderer.setAnimationLoop(null);render()},{once:true});
  try{await renderer.xr.setSession(next);renderer.setAnimationLoop(()=>renderer.render(scene,camera));return true}catch(e){await next.end().catch(()=>{});throw e}
 }
 return {setGrid,update,render,enterXR,reset(){yaw=.65;pitch=.72;distance=12;render()},stats:()=>({wet:wet.length,instances:water?.count||0,immersive:!!session}),dispose(){observer.disconnect();renderer.setAnimationLoop(null);disposeMeshes();cube.dispose();mat.dispose();surfaceMat.dispose();renderer.dispose()}};
}
