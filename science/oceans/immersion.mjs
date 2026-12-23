import * as THREE from 'three';
import {stations,stationPhysics} from './immersion-model.mjs';
import {waveSpectrum} from './wave-spectrum.mjs';
import {createStations} from './stations-scene.mjs';
const $=id=>document.getElementById(id),host=$('dive-stage'),canvas=$('dive-view');
let renderer,scene,camera,world,places,hud,hudTexture,hudCanvas,station=0,drag=null,yaw=0,pitch=0,session=null,frameTime=9,lastFrame=0,seen=true;
const small=matchMedia('(max-width:700px)').matches,size=small?32:64,spectrum=waveSpectrum(size,40,8,.35,42),FOV=60;
// where each station first looks [turn, tilt], and what is drawn there
const homes=[[.02,-.03],[0,.10],[0,-.02],[-.02,0],[0,-.42],[0,-.24]];
// share of the surface light: a percentage, then "1 in 10ⁿ", then none (the surface gets about 10²¹ photons a second on each square metre)
const lightText=f=>f>=.001?`${Number((f*100).toPrecision(2))}%`:f>=1e-20?`1 in 10${String(Math.round(-Math.log10(f))).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d])}`:'none';
const inView=[
 'Waves worked out for a wind of 8 m/s. The sun and clouds are drawn.',
 'Sunbeams, and a school of small fish. Look up to see the bright circle through which all daylight arrives.',
 'Lanternfish. Rows of <a href="https://www.whoi.edu/ocean-learning-hub/ocean-facts/lanternfishes/">light organs</a> shine along their bellies.',
 'No sunlight at all. A jelly and a chain of small animals make their own light.',
 'A sea cucumber on mud scattered with metal nodules, much as <a href="https://www.gu.se/en/research/deepccz-biodiversity-of-poorly-known-deep-sea-areas-targeted-for-seafloor-mining">photographed at 4,000 m</a> in the Pacific. The thin-armed animals are brittle stars.',
 'Snailfish, and small crustaceans called amphipods. The <a href="https://www.nhm.ac.uk/discover/news/2023/april/deepest-ever-fish-filmed-depth-8336-metres.html">deepest fish ever filmed</a> was a snailfish, at 8,336 m near Japan.'
];
function updateHUD(){
 const p=stationPhysics(station,$('dive-profile').value),ctx=hudCanvas.getContext('2d');ctx.clearRect(0,0,768,384);ctx.fillStyle='rgba(5,15,27,.95)';ctx.fillRect(0,0,768,384);ctx.strokeStyle='#d3ab67';ctx.lineWidth=5;ctx.strokeRect(8,8,752,368);
 ctx.fillStyle='#d3ab67';ctx.font='24px Inter,sans-serif';ctx.fillText('HIVE ACADEMY / OCEAN STATIONS',28,46);
 ctx.fillStyle='#fff';ctx.font='bold 36px sans-serif';ctx.fillText(p.name,28,100);
 ctx.font='30px sans-serif';ctx.fillText(p.depth.toLocaleString()+' m  •  '+p.temperature.toFixed(1)+' °C',28,154);ctx.fillText(p.pressure.toFixed(2)+' MPa absolute',28,204);
 ctx.font='24px Inter,sans-serif';ctx.fillText('Relative solar light: '+lightText(p.irradiance),28,252);
 ctx.fillStyle='#b7cde0';ctx.font='23px sans-serif';ctx.fillText('Conceptual scenery • reference physics',28,304);ctx.fillText('Controller trigger: next station',28,346);
 hudTexture.needsUpdate=true;
 $('dive-depth').textContent=p.depth.toLocaleString()+' m';$('dive-temp').textContent=p.temperature.toFixed(1)+' °C';$('dive-pressure').textContent=p.pressure.toFixed(2)+' MPa';$('dive-light').textContent=lightText(p.irradiance);$('dive-description').textContent=p.description;
 $('dive-station').value=String(station);$('dive-life').innerHTML=inView[station];
 for(const b of $('dive-rail').children){if(Number(b.dataset.station)===station)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')}
}
function buildStation(index){
 station=index;places.show(index);places.update(frameTime);places.scale(renderer.domElement.height,FOV);
 if(!session){[yaw,pitch]=homes[index];look()}updateHUD();render();
}
// a short dip to black between two depths; none where less motion is asked for
let diving=0;
function dive(index){
 if(session||matchMedia('(prefers-reduced-motion: reduce)').matches){buildStation(index);return}
 station=index;updateHUD();host.classList.add('is-diving');clearTimeout(diving);diving=setTimeout(()=>{buildStation(index);host.classList.remove('is-diving')},260);
}
function look(){camera.position.set(0,0,0);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0)}
function render(){if(renderer&&!session)renderer.render(scene,camera)}
function resize(){if(!renderer||session)return;const w=host.clientWidth||800,h=host.clientHeight||500;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();places?.scale(renderer.domElement.height,FOV);render()}
function loop(now){const dt=lastFrame?Math.min(.05,(now-lastFrame)/1000):0;lastFrame=now;if(document.hidden&&!session)return;const motion=$('dive-motion').checked;if(!session&&(!motion||!seen))return;if(motion){frameTime+=dt;places.update(frameTime)}renderer.render(scene,camera)}
function setup(){
 renderer=new THREE.WebGLRenderer({canvas,antialias:!small});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(FOV,1,.05,2400);places=createStations({small,wave:{size,frame:t=>spectrum.frame(t,.62)}});world=places.group;scene.add(world);
 hudCanvas=document.createElement('canvas');hudCanvas.width=768;hudCanvas.height=384;hudTexture=new THREE.CanvasTexture(hudCanvas);hudTexture.colorSpace=THREE.SRGBColorSpace;
 hud=new THREE.Mesh(new THREE.PlaneGeometry(1.85,.925),new THREE.MeshBasicMaterial({map:hudTexture,transparent:true,depthTest:false,toneMapped:false}));hud.position.set(0,-.5,-2.7);hud.renderOrder=10;hud.visible=false;scene.add(hud);
 for(let i=0;i<2;i++){const controller=renderer.xr.getController(i);controller.addEventListener('select',()=>{if(session)buildStation((station+1)%stations.length)});scene.add(controller)}
 new ResizeObserver(resize).observe(host);new IntersectionObserver(e=>{seen=e.at(-1).isIntersecting}).observe(host);resize();buildStation(0);renderer.setAnimationLoop(loop);
}
async function enter(){
 if(session){await session.end();return}
 try{
 const next=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});session=next;hud.visible=true;yaw=pitch=0;look();
 next.addEventListener('end',()=>{session=null;hud.visible=false;$('dive-xr').textContent='Enter VR';$('dive-status').textContent='Desktop observation mode';[yaw,pitch]=homes[station];resize();look();render()},{once:true});
 await renderer.xr.setSession(next);$('dive-xr').textContent='Exit VR';$('dive-status').textContent='Immersive VR · controller trigger advances station';
 }catch(e){if(session){try{await session.end()}catch{}session=null}hud.visible=false;$('dive-status').textContent='VR unavailable: '+e.message;render()}
}
try{
 setup();$('dive-status').textContent='Desktop observation mode';$('dive-motion').checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 $('dive-station').onchange=e=>dive(Number(e.target.value));$('dive-rail').onclick=e=>{const b=e.target.closest('button');if(b)dive(Number(b.dataset.station))};$('dive-profile').onchange=()=>{updateHUD();render()};$('dive-next').onclick=()=>dive((station+1)%stations.length);$('dive-prev').onclick=()=>dive((station+stations.length-1)%stations.length);
 $('dive-reset').onclick=()=>{[yaw,pitch]=homes[station];look();render()};
 $('dive-motion').onchange=render;
 canvas.addEventListener('pointerdown',e=>{if(session)return;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag||session)return;yaw-=(e.clientX-drag[0])*.005;pitch=Math.max(-1.4,Math.min(1.4,pitch-(e.clientY-drag[1])*.005));drag=[e.clientX,e.clientY];look();render()});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{drag=null});
 canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();yaw+=(e.key==='ArrowLeft'?1:e.key==='ArrowRight'?-1:0)*.12;pitch=Math.max(-1.4,Math.min(1.4,pitch+(e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0)*.12));look();render()});
 if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>{if(ok){$('dive-xr').disabled=false;$('dive-xr').onclick=enter;$('dive-status').textContent='Desktop mode · immersive VR available'}}).catch(()=>{});
 window.__oceanDiveStats=()=>({station,depth:stations[station].depth,immersive:!!session,objects:world.children.length,webgl:true});
}catch(e){$('dive-status').textContent='3D view unavailable. Reference stations and depth data remain accessible.';const fallback=()=>{const p=stationPhysics(Number($('dive-station').value),$('dive-profile').value);$('dive-depth').textContent=p.depth+' m';$('dive-temp').textContent=p.temperature.toFixed(1)+' °C';$('dive-pressure').textContent=p.pressure.toFixed(2)+' MPa';$('dive-light').textContent=lightText(p.irradiance);$('dive-description').textContent=p.description;$('dive-life').innerHTML=inView[p.id?stations.findIndex(q=>q.id===p.id):0]};$('dive-rail').hidden=true;$('dive-station').onchange=$('dive-profile').onchange=fallback;fallback();console.warn(e)}
