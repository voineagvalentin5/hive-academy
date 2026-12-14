import * as THREE from 'three';
import {attachXRHands} from '/learning/xr-hands.js';
import {oceanGeometry,fieldValue,cellReading} from './digital-ocean-model.mjs';
import {localOcean} from './local-ocean-view.mjs';
export function digitalView(canvas,onSelect,onXR){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:!matchMedia('(max-width:700px)').matches});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x0b1523);const root=new THREE.Group();scene.add(root);
 const camera=new THREE.PerspectiveCamera(48,1,.02,100),dummy=new THREE.Object3D(),color=new THREE.Color(),ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
 scene.add(new THREE.HemisphereLight(0xd3eaff,0x4b5361,2));const sun=new THREE.DirectionalLight(0xffe4bf,2.4);sun.position.set(-4,8,6);scene.add(sun);
 const base=new THREE.Mesh(new THREE.BoxGeometry(8.4,.12,5.9),new THREE.MeshStandardMaterial({color:0x172637}));base.position.y=-5.7;root.add(base);
 const hudCanvas=document.createElement('canvas');hudCanvas.width=1024;hudCanvas.height=512;const texture=new THREE.CanvasTexture(hudCanvas);texture.colorSpace=THREE.SRGBColorSpace;
 const hud=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.75),new THREE.MeshBasicMaterial({map:texture,depthTest:false,toneMapped:false}));hud.position.set(0,.58,-2.5);hud.renderOrder=100;hud.visible=false;scene.add(hud);
 const local=localOcean(scene);let localMode='tabletop',localYaw=0,localPitch=0,localRAF=0;
 let grid,d,options,selected=-1,mesh=[],arrows=[],marker,rows=[],shown=[[],[],[]],yaw=.7,pitch=.62,distance=13,drag=null,session=null,w0=0,h0=0;
 const cube=new THREE.BoxGeometry(1,1,1);
 function clear(){for(const o of [...mesh,...arrows,marker].filter(Boolean)){root.remove(o);if(o.isInstancedMesh)o.dispose();else o.geometry.dispose();o.material.dispose()}mesh=[];arrows=[];marker=null}
 function resize(){if(session)return;const w=canvas.clientWidth||800,h=canvas.clientHeight||500;if(w!==w0||h!==h0){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();w0=w;h0=h}if(localMode==='tabletop'){camera.position.set(distance*Math.cos(pitch)*Math.sin(yaw),distance*Math.sin(pitch),distance*Math.cos(pitch)*Math.cos(yaw));camera.lookAt(0,-.8,0)}else{camera.position.set(0,0,0);camera.rotation.order='YXZ';camera.rotation.set(localPitch,localYaw,0)}}
 function render(){if(!session){resize();local.update(performance.now());renderer.render(scene,camera)}}
 function animation(now){localRAF=0;if(session||localMode==='tabletop'||document.hidden||!options?.localMotion)return;render();localRAF=requestAnimationFrame(animation)}
 function syncLocal(){if(localRAF){cancelAnimationFrame(localRAF);localRAF=0}if(!session&&localMode!=='tabletop'&&!document.hidden&&options?.localMotion)localRAF=requestAnimationFrame(animation)}
 document.addEventListener('visibilitychange',syncLocal);
 function setGrid(g){clear();grid=g;const n=g.cells.length;
 for(let l=0;l<3;l++){const m=new THREE.InstancedMesh(cube,new THREE.MeshStandardMaterial({roughness:.75,metalness:.04}),n);m.count=0;m.frustumCulled=false;mesh.push(m);root.add(m)}
 for(let l=0;l<2;l++){const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*18),3).setUsage(THREE.DynamicDrawUsage));const a=new THREE.LineSegments(geom,new THREE.LineBasicMaterial({color:l?0x9ddcff:0xffe5b0}));a.frustumCulled=false;arrows.push(a);root.add(a)}
 marker=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0xffd58c,wireframe:true,depthTest:false}));marker.renderOrder=20;root.add(marker);base.position.y=-Math.max(...g.cells.map(c=>c.H))/2200-.19;
 }
 function box(m,k,r,b,t,c){dummy.position.set(r.x,(b+t)/2,r.z);dummy.scale.set(r.dx*.97,Math.max(.001,t-b),r.dz*.97);dummy.updateMatrix();m.setMatrixAt(k,dummy.matrix);m.setColorAt(k,c)}
 function hudDraw(){const c=cellReading(grid,d,selected),ctx=hudCanvas.getContext('2d');ctx.fillStyle='#101c2b';ctx.fillRect(0,0,1024,512);ctx.strokeStyle='#d2af75';ctx.lineWidth=5;ctx.strokeRect(8,8,1008,496);ctx.font='27px sans-serif';ctx.fillStyle='#d2af75';ctx.fillText('HIVE ACADEMY / DIGITAL OCEAN',30,49);ctx.fillStyle='#e9f3ff';ctx.font='34px sans-serif';ctx.fillText('Model time '+(d.seconds/3600).toFixed(2)+' h',30,102);if(c){ctx.font='28px sans-serif';ctx.fillText('Cell '+(selected+1)+'  ·  depth '+c.depth.toFixed(1)+' m',30,155);ctx.fillText('Interface depth '+c.interfaceDepth.toFixed(1)+' m',30,201);for(let l=0;l<2;l++){const a=c.layers[l];ctx.fillStyle=l?'#91d6ff':'#f4d49c';ctx.fillText((l?'Lower':'Upper')+'  '+a.temperature.toFixed(2)+' °C · '+a.salinity.toFixed(2)+' g/kg',30,260+l*86);ctx.fillText('Speed '+a.speed.toFixed(4)+' m/s',30,295+l*86)}}ctx.fillStyle='#b7cde0';ctx.font='23px sans-serif';ctx.fillText('Trigger: select next visible wet cell · geometry exaggerated',30,478);texture.needsUpdate=true}
 function update(state,opts,sel){d=state;options=opts;selected=sel;rows=oceanGeometry(grid,d,opts);shown=[[],[],[]];let counts=[0,0,0],arrowCount=[0,0];const speedMax=Math.max(.002,d.peakSpeed);
 for(const r of rows){if(!r.visible)continue;box(mesh[0],counts[0]++,r,r.bed-.13,r.bed,color.set(r.wet?0x57616a:r.known?0x887653:0x292d36));shown[0].push(r.i);
 if(!r.wet)continue;
 for(let l=0;l<2;l++){const p=l?r.lower:r.upper;if(!p.visible)continue;const v=fieldValue(d,r.i,l,opts.field).fraction;color.setRGB(.05+.82*v,.16+.30*v,.60-.44*v);box(mesh[l+1],counts[l+1]++,r,p.bottom,p.top,color);shown[l+1].push(r.i);
 if(opts.arrows){const a=arrows[l].geometry.attributes.position,k=arrowCount[l]++*6,u=d.ux[l][r.i],w=-d.uy[l][r.i],s=Math.hypot(u,w),len=Math.min(r.dx,r.dz)*.85*Math.sqrt(s/speedMax),dx=s?u/s*len:0,dz=s?w/s*len:0,y=p.top+.035,X=r.x+dx,Z=r.z+dz;
 a.setXYZ(k,r.x,y,r.z);a.setXYZ(k+1,X,y,Z);a.setXYZ(k+2,X,y,Z);a.setXYZ(k+3,X-dx*.3-dz*.23,y,Z-dz*.3+dx*.23);a.setXYZ(k+4,X,y,Z);a.setXYZ(k+5,X-dx*.3+dz*.23,y,Z-dz*.3-dx*.23)}
 }}
 for(let l=0;l<3;l++){mesh[l].count=counts[l];mesh[l].instanceMatrix.needsUpdate=true;if(mesh[l].instanceColor)mesh[l].instanceColor.needsUpdate=true;if(counts[l])mesh[l].computeBoundingSphere()}
 for(let l=0;l<2;l++){arrows[l].geometry.attributes.position.needsUpdate=true;arrows[l].geometry.setDrawRange(0,arrowCount[l]*6)}
 const r=rows[sel];marker.visible=!!(r?.wet&&r.visible);if(marker.visible){const p=opts.mode==='lower'?r.lower:r.upper;marker.position.set(r.x,opts.mode==='terrain'?r.bed+.04:p.top+.04,r.z);marker.scale.set(r.dx,.07,r.dz)}
 const previous=localMode;localMode=opts.viewMode||'tabletop';root.visible=localMode==='tabletop';local.configure(localMode,cellReading(grid,d,sel),opts.localDepth||0,opts.localMotion!==false);if(previous!==localMode){localYaw=localPitch=0;syncLocal()}else if(localMode!=='tabletop'&&!localRAF)syncLocal();hudDraw();render();
 }
 function nextCell(){const list=[...new Set([...shown[1],...shown[2],...shown[0].filter(i=>grid.cells[i].wet)])];if(list.length)onSelect(list[(list.indexOf(selected)+1)%list.length])}
 canvas.addEventListener('pointerdown',e=>{if(session)return;drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag||session)return;if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>4)drag.moved=true;if(drag.moved){if(localMode==='tabletop'){yaw-=(e.clientX-drag.x)*.007;pitch=Math.max(.1,Math.min(1.45,pitch+(e.clientY-drag.y)*.006))}else{localYaw-=(e.clientX-drag.x)*.005;localPitch=Math.max(-1.4,Math.min(1.4,localPitch-(e.clientY-drag.y)*.005))}drag.x=e.clientX;drag.y=e.clientY;render()}});
 canvas.addEventListener('pointerup',e=>{if(drag&&!drag.moved&&grid&&localMode==='tabletop'){const r=canvas.getBoundingClientRect();pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(mesh.filter(m=>m.count>0))[0];if(hit){const i=shown[mesh.indexOf(hit.object)][hit.instanceId];if(grid.cells[i]?.wet)onSelect(i)}}drag=null});
 for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>drag=null);
 canvas.addEventListener('wheel',e=>{e.preventDefault();distance=Math.max(5,Math.min(24,distance+e.deltaY*.009));render()},{passive:false});
 canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){const delta=(e.key==='ArrowLeft'?1:-1)*.12;if(localMode==='tabletop')yaw+=delta;else localYaw+=delta;e.preventDefault();render()}else if(e.key==='ArrowUp'||e.key==='ArrowDown'){const delta=e.key==='ArrowUp'?.1:-.1;if(localMode==='tabletop')pitch=Math.max(.1,Math.min(1.45,pitch+delta));else localPitch=Math.max(-1.4,Math.min(1.4,localPitch+delta));e.preventDefault();render()}});
 new ResizeObserver(render).observe(canvas);for(let i=0;i<2;i++){const c=renderer.xr.getController(i);c.addEventListener('select',()=>{if(session)nextCell()});scene.add(c)}
 // Quest controllers: grip grabs the tabletop (both grips resize and turn it), the stick turns it and moves it nearer or farther, B resets the view
 attachXRHands(THREE,renderer,scene,camera,{});
 async function toggleXR(){if(session){await session.end();return}const next=await navigator.xr.requestSession('immersive-vr');session=next;root.scale.setScalar(.19);root.position.set(0,-.35,-2.4);camera.position.set(0,0,0);camera.rotation.set(0,0,0);hud.visible=true;next.addEventListener('end',()=>{session=null;root.scale.setScalar(1);root.position.set(0,0,0);hud.visible=false;renderer.setAnimationLoop(null);w0=h0=0;render();syncLocal();onXR(false)},{once:true});try{await renderer.xr.setSession(next);syncLocal();renderer.setAnimationLoop(now=>{local.update(now);renderer.render(scene,camera)});onXR(true)}catch(e){await next.end().catch(()=>{});throw e}}
 return {setGrid,update,toggleXR,nextCell,reset(){yaw=.7;pitch=.62;distance=13;localYaw=localPitch=0;render()},stats:()=>({terrain:mesh[0]?.count||0,upper:mesh[1]?.count||0,lower:mesh[2]?.count||0,clamped:rows.filter(r=>r.visible&&r.clamped).length,immersive:!!session,local:local.stats()})};
}
