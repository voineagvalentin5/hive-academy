import * as THREE from 'three';
import {attachXRHands} from '/learning/xr-hands.js';
import {stations,stationPhysics,seabedHeight} from './immersion-model.mjs';
import {waveSpectrum} from './wave-spectrum.mjs';
const $=id=>document.getElementById(id),host=$('dive-stage'),canvas=$('dive-view');
let renderer,scene,camera,world,hud,hudTexture,hudCanvas,station=0,drag=null,yaw=0,pitch=0,session=null,frameTime=0,lastFrame=0,lastWave=0,waveMesh=null,particles=null,lightGroup=null;
const wave=waveSpectrum(32,40,8,0,42),small=matchMedia('(max-width:700px)').matches;
const color=new THREE.Color();
function disposeGroup(g){for(const child of [...g.children]){child.traverse(o=>{o.geometry?.dispose();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];for(const m of a)m.dispose()}});g.remove(child)}}
function updateHUD(){
 const p=stationPhysics(station,$('dive-profile').value),ctx=hudCanvas.getContext('2d');ctx.clearRect(0,0,768,384);ctx.fillStyle='rgba(5,15,27,.95)';ctx.fillRect(0,0,768,384);ctx.strokeStyle='#d3ab67';ctx.lineWidth=5;ctx.strokeRect(8,8,752,368);
 ctx.fillStyle='#d3ab67';ctx.font='24px sans-serif';ctx.fillText('HIVE ACADEMY / OCEAN STATIONS',28,46);
 ctx.fillStyle='#fff';ctx.font='bold 36px sans-serif';ctx.fillText(p.name,28,100);
 ctx.font='30px sans-serif';ctx.fillText(p.depth.toLocaleString()+' m  •  '+p.temperature.toFixed(1)+' °C',28,154);ctx.fillText(p.pressure.toFixed(2)+' MPa absolute',28,204);
 ctx.font='24px sans-serif';ctx.fillText('Relative solar light: '+(p.irradiance*100).toExponential(2)+' %',28,252);
 ctx.fillStyle='#b7cde0';ctx.font='23px sans-serif';ctx.fillText('Conceptual scenery • reference physics',28,304);ctx.fillText('Controller trigger: next station',28,346);
 hudTexture.needsUpdate=true;
 $('dive-depth').textContent=p.depth.toLocaleString()+' m';$('dive-temp').textContent=p.temperature.toFixed(1)+' °C';$('dive-pressure').textContent=p.pressure.toFixed(2)+' MPa';$('dive-light').textContent=(p.irradiance*100).toExponential(2)+'%';$('dive-description').textContent=p.description;
 $('dive-station').value=String(station);
}
function buildStation(index){
 station=index;disposeGroup(world);waveMesh=particles=lightGroup=null;
 const p=stations[index],surface=index===0,shallow=index===1,bed=index>=4;
 scene.background=new THREE.Color(surface?0x94b9d2:shallow?0x135779:index===2?0x071c35:0x020910);
 scene.fog=new THREE.FogExp2(scene.background,surface?.008:shallow?.035:.055);
 if(surface){
 const g=new THREE.PlaneGeometry(40,40,32,32);g.rotateX(-Math.PI/2);waveMesh=new THREE.Mesh(g,new THREE.MeshPhongMaterial({color:0x175e84,specular:0xc4e8ff,shininess:100,side:THREE.DoubleSide}));waveMesh.position.set(0,-1.7,-8);world.add(waveMesh);
 const sun=new THREE.Mesh(new THREE.SphereGeometry(1.8,20,16),new THREE.MeshBasicMaterial({color:0xffe8b2}));sun.position.set(-14,18,-65);world.add(sun);lastWave=-1;
 }else{
 const count=small?280:650,arr=new Float32Array(count*3);
 let rand=42;const rnd=()=>{rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/4294967296};
 for(let i=0;i<count;i++){arr[3*i]=(rnd()-.5)*34;arr[3*i+1]=(rnd()-.5)*16;arr[3*i+2]=(rnd()-.5)*34}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(arr,3));particles=new THREE.Points(g,new THREE.PointsMaterial({color:0x9cd4e5,size:.045,transparent:true,opacity:.52,depthWrite:false}));world.add(particles);
 if(shallow){const ceiling=new THREE.Mesh(new THREE.PlaneGeometry(55,55),new THREE.MeshBasicMaterial({color:0x5aaecb,transparent:true,opacity:.25,side:THREE.DoubleSide}));ceiling.rotation.x=Math.PI/2;ceiling.position.y=8;world.add(ceiling);
 lightGroup=new THREE.Group();for(let i=0;i<5;i++){const beam=new THREE.Mesh(new THREE.ConeGeometry(2.2,15,16,1,true),new THREE.MeshBasicMaterial({color:0x80daef,transparent:true,opacity:.035,depthWrite:false,side:THREE.DoubleSide}));beam.position.set(-10+5*i,2,-9-i*2);beam.rotation.z=.2;lightGroup.add(beam)}world.add(lightGroup)}
 if(bed){const g=new THREE.PlaneGeometry(46,46,48,48);g.rotateX(-Math.PI/2);const a=g.attributes.position;
 for(let i=0;i<a.count;i++)a.setY(i,seabedHeight(a.getX(i),a.getZ(i),index===5));g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:index===5?0x5c5551:0x776e60,roughness:.96}));m.position.y=-4.5;world.add(m)}
 }
 const lamp=new THREE.PointLight(0xbce3ff,surface?0:shallow?10:26,28,1.6);lamp.position.set(0,1,-1);world.add(lamp);
 updateHUD();if(surface)updateWaves(performance.now()+100);if(!session)look();render();
}
function updateWaves(now){
 if(!waveMesh||now-lastWave<90)return;lastWave=now;const f=wave.frame(frameTime,.4),a=waveMesh.geometry.attributes.position,n=32,step=40/n;
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const q=(j%n)*n+i%n,k=j*(n+1)+i;a.setXYZ(k,-20+i*step+f.dx[q],f.height[q],-20+j*step+f.dy[q])}
 a.needsUpdate=true;waveMesh.geometry.computeVertexNormals();
}
function look(){camera.position.set(0,0,0);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0)}
function render(){if(renderer&&!session)renderer.render(scene,camera)}
function resize(){if(!renderer||session)return;const w=host.clientWidth||800,h=host.clientHeight||500;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();render()}
function loop(now){const dt=lastFrame?Math.min(.05,(now-lastFrame)/1000):0;lastFrame=now;if(document.hidden&&!session)return;const motion=$('dive-motion').checked;if(!session&&!motion)return;if(motion){frameTime+=dt;updateWaves(now);if(particles)particles.rotation.y=frameTime*.008}renderer.render(scene,camera)}
function setup(){
 renderer=new THREE.WebGLRenderer({canvas,antialias:!small});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(70,1,.05,100);world=new THREE.Group();scene.add(world);
 scene.add(new THREE.HemisphereLight(0xcde6ff,0x32404c,1.6));const sun=new THREE.DirectionalLight(0xfff2d9,2.3);sun.position.set(-10,14,-6);scene.add(sun);
 hudCanvas=document.createElement('canvas');hudCanvas.width=768;hudCanvas.height=384;hudTexture=new THREE.CanvasTexture(hudCanvas);hudTexture.colorSpace=THREE.SRGBColorSpace;
 hud=new THREE.Mesh(new THREE.PlaneGeometry(1.85,.925),new THREE.MeshBasicMaterial({map:hudTexture,transparent:true,depthTest:false,toneMapped:false}));hud.position.set(0,-.5,-2.7);hud.renderOrder=10;hud.visible=false;scene.add(hud);
 for(let i=0;i<2;i++){const controller=renderer.xr.getController(i);controller.addEventListener('select',()=>{if(session)buildStation((station+1)%stations.length)});scene.add(controller)}
 // Quest controllers: grip grabs the station (both grips resize and turn it), the stick turns it and moves it nearer or farther, B resets the view
 attachXRHands(THREE,renderer,scene,camera,{});
 new ResizeObserver(resize).observe(host);resize();buildStation(0);renderer.setAnimationLoop(loop);
}
async function enter(){
 if(session){await session.end();return}
 try{
 const next=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});session=next;hud.visible=true;yaw=pitch=0;look();
 next.addEventListener('end',()=>{session=null;hud.visible=false;$('dive-xr').textContent='Enter VR';$('dive-status').textContent='Desktop observation mode';resize();look();render()},{once:true});
 await renderer.xr.setSession(next);$('dive-xr').textContent='Exit VR';$('dive-status').textContent='Immersive VR · controller trigger advances station';
 }catch(e){if(session){try{await session.end()}catch{}session=null}hud.visible=false;$('dive-status').textContent='VR unavailable: '+e.message;render()}
}
try{
 setup();$('dive-status').textContent='Desktop observation mode';$('dive-motion').checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 $('dive-station').onchange=e=>buildStation(Number(e.target.value));$('dive-profile').onchange=()=>{updateHUD();render()};$('dive-next').onclick=()=>buildStation((station+1)%stations.length);$('dive-prev').onclick=()=>buildStation((station+stations.length-1)%stations.length);
 $('dive-reset').onclick=()=>{yaw=pitch=0;look();render()};
 $('dive-motion').onchange=render;
 canvas.addEventListener('pointerdown',e=>{if(session)return;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag||session)return;yaw-=(e.clientX-drag[0])*.005;pitch=Math.max(-1.4,Math.min(1.4,pitch-(e.clientY-drag[1])*.005));drag=[e.clientX,e.clientY];look();render()});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{drag=null});
 canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();yaw+=(e.key==='ArrowLeft'?1:e.key==='ArrowRight'?-1:0)*.12;pitch=Math.max(-1.4,Math.min(1.4,pitch+(e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0)*.12));look();render()});
 if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>{if(ok){$('dive-xr').disabled=false;$('dive-xr').onclick=enter;$('dive-status').textContent='Desktop mode · immersive VR available'}}).catch(()=>{});
 window.__oceanDiveStats=()=>({station,depth:stations[station].depth,immersive:!!session,objects:world.children.length,webgl:true});
}catch(e){$('dive-status').textContent='3D view unavailable. Reference stations and depth data remain accessible.';const fallback=()=>{const p=stationPhysics(Number($('dive-station').value),$('dive-profile').value);$('dive-depth').textContent=p.depth+' m';$('dive-temp').textContent=p.temperature.toFixed(1)+' °C';$('dive-pressure').textContent=p.pressure.toFixed(2)+' MPa';$('dive-light').textContent=(100*p.irradiance).toExponential(2)+'%';$('dive-description').textContent=p.description};$('dive-station').onchange=$('dive-profile').onchange=fallback;fallback();console.warn(e)}
