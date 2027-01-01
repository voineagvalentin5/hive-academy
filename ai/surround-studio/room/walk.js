import * as T from '/science/matter/optics/vendor/three-0.160.0/three.module.min.js'
import {furnish} from './space.js?v=seat1'
export function walk({canvas,tracks,live,act,isMix,adjust,orient}){
 const r=new T.WebGLRenderer({canvas,antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.03,30),stage=furnish(s)
 s.background=new T.Color(0x151719)
 const group=new T.Group();s.add(group)
 const colors=[0x9effff,0xffbf68,0x7bcaff,0x98ffed,0xffda86,0xd4baff,0xaaffcf,0xffab93,0x89ddff,0xf5c5e7,0xa3ffc5,0xffe59a]
 const grid=new T.GridHelper(4,22,0xffde80,0x80ecff);grid.material.transparent=true;grid.material.opacity=.22;grid.position.set(0,.05,-.4);group.add(grid)
 const stems=colors.map((color,i)=>{
  const p=new T.Group();group.add(p);p.userData={key:'s'+i,label:''}
  const sphere=new T.Mesh(new T.SphereGeometry(.16,36,24),new T.MeshPhysicalMaterial({color,metalness:.4,roughness:.17,transparent:true,opacity:.76,emissive:color,emissiveIntensity:.28}));p.add(sphere)
  for(let j=0;j<3;j++){
   const ring=new T.Mesh(new T.TorusGeometry(.178+j*.034,.002,6,72),new T.MeshBasicMaterial({color,transparent:true,opacity:.8-j*.23}));ring.rotation.x=1.32+j*.11;p.add(ring)
  }
  const line=new T.Mesh(new T.CylinderGeometry(.002,.002,1),new T.MeshBasicMaterial({color}));p.add(line)
  return {p,line,sphere}
 })
 const all=[...stage.hits,...stems.map(o=>o.p)],buttons=all.map(o=>{
  const b=document.createElement('button');b.className='point';b.dataset.key=o.userData.key
  b.onclick=()=>act(o.userData.key);document.querySelector('#points').append(b);return b
 })
 const ray=new T.Raycaster(),v=new T.Vector3()
 let seated=false,zoom=0,turn=0,tilt=0,current=0,yaw=0,pitch=0,near=false,held=null,dist=0
 function resize(){cam.aspect=innerWidth/innerHeight;cam.fov=T.MathUtils.clamp(2*Math.atan(.68/cam.aspect)*180/Math.PI,48,86);cam.updateProjectionMatrix();r.setPixelRatio(Math.min(devicePixelRatio,1.65));r.setSize(innerWidth,innerHeight,false)}
 resize();addEventListener('resize',resize)
 const reset=()=>{zoom=turn=tilt=0}
 function hit(e){
  ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
  for(const {object} of ray.intersectObjects(isMix()?stems.map(o=>o.sphere):stage.hits,true)){
   let o=object;while(o&&!o.userData.key)o=o.parent
   if(o&&o.visible)return o.userData.key
  }
 }
 const pointers=new Map(),distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])}
 function down(e){
  const key=e.target.dataset.key||hit(e)
  e.target.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
  if(pointers.size>1){dist=distance();held=null;return}
  held={key,x:e.clientX,y:e.clientY,turn,tilt,drag:false}
 }
 function move(e){
  if(!pointers.has(e.pointerId))return
  pointers.set(e.pointerId,[e.clientX,e.clientY])
  if(pointers.size>1){const d=distance();zoom=T.MathUtils.clamp(zoom+(d-dist)/220,0,1.35);dist=d;return}
  if(!held)return
  const dx=e.clientX-held.x,dy=e.clientY-held.y
  if(Math.hypot(dx,dy)<5&&!held.drag)return
  held.drag=true
  if(seated&&/^s\d+$/.test(held.key)){
   const t=tracks()[+held.key.slice(1)]
   if(!t)return
   ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
   held.radius??=Math.max(.6,Math.hypot(t.x*3,(.5-t.y)*2,t.z*3.5))
   adjust(held.key,0,0,0,ray.ray.direction.clone().multiplyScalar(held.radius))
   return
  }
  if(held.key?.match(/^[fs]\d+$/))adjust(held.key,e.clientX,e.clientY,e.movementY||dy-(held.last||0)),held.last=dy
  else if(seated){turn=held.turn+dx/innerWidth*3.8;tilt=T.MathUtils.clamp(held.tilt+dy/innerHeight*2,-1.43,1.43)}
  else{turn=T.MathUtils.clamp(held.turn-dx/innerWidth*2,-1.16,1.16);tilt=T.MathUtils.clamp(held.tilt+dy/innerHeight,-.38,.47)}
 }
 function up(e){
  pointers.delete(e.pointerId)
  if(e.type==='pointerup'&&held&&!held.drag){if(held.key)act(held.key);else{turn=seated?Math.round(yaw/(2*Math.PI))*2*Math.PI:0;tilt=0}}
  held=null
 }
 for(const el of [canvas,...buttons]){
  el.onpointerdown=down;el.onpointermove=move;el.onpointerup=el.onpointercancel=up
  if(el!==canvas)el.onclick=e=>{if(!e.detail)act(el.dataset.key)}
 }
 canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom-e.deltaY*.0015,0,1.35)}
 function tick(ms){
  current+=(zoom-current)*.17;yaw+=(turn-yaw)*.1;pitch+=(tilt-pitch)*.1
  const a=Math.min(current,1),portrait=cam.aspect<.8,wide=portrait?Math.min(4.35,1.98/cam.aspect):2.33
  if(seated){
   cam.position.set(0,1.55,0);cam.rotation.set(pitch,yaw,0,'YXZ')
   const fov=(portrait?99:76)-current*26
   if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
   orient(yaw,pitch)
  }else{
  cam.position.set(yaw*.97,1.62+a*.4,wide+(portrait?.59-wide:-2.66)*a-(current-a)*1.6)
  cam.lookAt(yaw*2,1.27-.19*a+pitch*2,-2.04)
  }
  stage.refresh(ms,tracks(),live());group.visible=isMix()
  stems.forEach(({p,sphere,line},i)=>{
   const t=tracks()[i];p.visible=!!t;if(!t)return
   if(seated)p.position.set(t.x*3,1.55+(.5-t.y)*2,-t.z*3.5)
   else p.position.set(t.x*(portrait?1.85:1.58),1.35+(.48-t.y)*2.7,-.45-t.z*.72)
   p.userData.label=t.label;line.scale.y=p.position.y-.05;line.position.y=-line.scale.y/2
   const n=live()?.nodes[i];sphere.scale.setScalar(1+(n?Math.abs(n.samples[4])*.6:0));sphere.material.opacity=t.mute?.19:.78
  })
  r.render(s,cam)
  all.forEach((o,i)=>{
   const b=buttons[i],k=o.userData.key,orb=/^s\d+$/.test(k),fader=/^f\d+$/.test(k)
   const label=fader?tracks()[+k.slice(1)]?.label:o.userData.label
   if(fader&&current<.43||!label||orb!==group.visible||!o.visible){b.hidden=true;return}
   if(b.getAttribute('aria-label')!==label){b.setAttribute('aria-label',label);b.dataset.label=label}
   v.copy(o.position);if(fader||k==='make'||k==='mix'||k==='add')v.y+=.09
   if(fader)v.z+=.12
   v.project(cam);b.hidden=v.z>1||Math.abs(v.x)>.99||Math.abs(v.y)>.91
   b.style.left=(v.x+1)*50+'%';b.style.top=(1-v.y)*50+'%'
   b.classList.toggle('orb',orb);b.classList.toggle('fader',fader)
  })
 }
 r.setAnimationLoop(tick)
 return {seat(on){seated=on;reset();current=yaw=pitch=0;near=false;resize();orient(0,0)},lights:stage.lights,reset,focus(){near=zoom<.55;reset();zoom=near?1:0;return near},overview(){near=false;reset()}}
}