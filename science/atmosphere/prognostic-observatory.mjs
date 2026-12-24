// Global fluid: one shallow layer of fluid on a turning sphere. Every color, line and number comes from the solver's own state.
import * as THREE from '/tour/vendor/build/three.module.js';
import {handheld,globeSegments,researchEarth} from './globe-render-budget.mjs';
import {sphericalMesh} from './spherical-mesh.mjs';
import {sphericalMomentum} from './spherical-momentum.mjs';
import {sphericalReference} from './spherical-reference.mjs';
import {flowSampler} from './flow-inspector.mjs';
import {streamlineField} from './streamline-field.mjs';
import {createWindLines,runWindLines} from './wind-lines.mjs';
import {jetDiagnostics} from './jet-diagnostics.mjs';
import {sphericalLIC} from './spherical-lic.mjs';
import {createGlobeStage,toScene} from './globe-stage.mjs';
import {createFieldMesh} from './field-mesh.mjs';
import {placeName,towards,whole,metrics,checks,saveCsv} from './globe-text.mjs';
import {LOW_HIGH,TWO_SIDED,rampCss} from '../lab-core/ramp.mjs';
import {sci,signed} from '../lab-core/format.mjs';
const $=id=>document.getElementById(id),host=$('view'),G=9.80616,R=6371220,OMEGA=7.292e-5,HOUR=3600,LAST=48*HOUR;
const stage=createGlobeStage(THREE,{host,canvas:$('globe'),onPick:r=>{selection=r;inspect();stage.render()},onFail:()=>{$('status').textContent='The 3D globe needs WebGL. The model and the CSV file still work.'}}),group=stage.group;
researchEarth(THREE,group,()=>stage.drawNext(),()=>{$('status').textContent='The picture of the Earth did not load. The model still works.'});
const windLines=createWindLines(THREE,{radius:1.032}),syncLines=runWindLines({host,lines:[windLines],draw:stage.render});group.add(windLines.object);
const segments=(color,order)=>{const o=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({...color,transparent:true,opacity:.9,depthWrite:false}));o.renderOrder=order;group.add(o);return o};
const arrows=segments({color:0xe8f5ff},4),trails=segments({vertexColors:true,blending:THREE.AdditiveBlending},5),marker=new THREE.Mesh(new THREE.SphereGeometry(.014,16,12),new THREE.MeshBasicMaterial({color:0xffdf8a}));marker.visible=false;group.add(marker);
function fill(o,position,color){o.geometry.dispose();o.geometry=new THREE.BufferGeometry();o.geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));if(color)o.geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3))}
let mesh,solver,ref,frame,config,field,sampler,streamEngine,diagEngine,derived,selection=null,particles=[],timer=null,stats;
const vector=i=>Array.from(frame.velocity.subarray(3*i,3*i+3));

// ---------------------------------------------------------------- four ways to show the wind
let texture=null; // fine streaks along the wind: line integral convolution of fixed noise
function resetTexture(){if(texture){group.remove(texture.mesh);texture.mesh.geometry.dispose();texture.mesh.material.dispose();texture.map.dispose()}const w=handheld?96:192,h=w/2,map=new THREE.DataTexture(new Uint8Array(w*h*4),w,h,THREE.RGBAFormat);map.wrapS=THREE.RepeatWrapping;map.minFilter=map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
 const m=new THREE.Mesh(new THREE.SphereGeometry(1.021,...globeSegments),new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{flow:{value:map}},vertexShader:'varying vec3 r;void main(){r=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D flow;varying vec3 r;void main(){vec3 p=normalize(vec3(r.x,-r.z,r.y));vec2 uv=vec2(atan(p.y,p.x)/6.28318530718+.5,asin(clamp(p.z,-1.,1.))/3.14159265359+.5);vec4 c=texture2D(flow,uv);gl_FragColor=vec4(c.rgb,c.a*.42);}'}));m.renderOrder=3;group.add(m);
 texture={mesh:m,map,engine:sphericalLIC(mesh,sampler,{width:w,height:h,steps:handheld?5:7,arc:.018}),frame:null,active:0}}
function paintTexture(){texture.mesh.visible=$('lic').checked;if(!texture.mesh.visible)return 0;if(texture.frame!==frame){const q=texture.engine.texture(frame,{minSpeed:config.fast*.012,speedScale:config.fast});texture.map.image.data.set(q.rgba);texture.map.needsUpdate=true;texture.frame=frame;texture.active=q.active}return texture.active}
function paintLines(){const on=$('streamlines').checked,count=windLines.set(on?streamEngine.seeds(handheld?150:320).map(seed=>streamEngine.trace(frame,seed,{minSpeed:config.fast*.012})):[],config.fast);windLines.object.visible=on;syncLines();return count}
function paintArrows(){const p=[],every=Math.max(1,Math.ceil(mesh.cells.length/(handheld?160:340)));for(let i=0;i<mesh.cells.length;i+=every){const v=vector(i),speed=Math.hypot(...v);if(speed<config.fast*.008)continue;const a=new THREE.Vector3(...toScene(mesh.cells[i].center,1.028)),d=new THREE.Vector3(...toScene(v)).normalize(),side=new THREE.Vector3().crossVectors(a,d).normalize(),length=.105*Math.min(1.2,Math.sqrt(speed/config.fast)),b=a.clone().addScaledVector(d,length).normalize().multiplyScalar(1.028),c=b.clone().addScaledVector(d,-length*.29);p.push(...a,...b,...b,...c.clone().addScaledVector(side,length*.16),...b,...c.clone().addScaledVector(side,-length*.16))}fill(arrows,p);arrows.visible=$('vectors').checked;return p.length/18}
function moveParticles(old,next){const dt=next.time-old.time,n=Math.max(1,Math.ceil(dt/600)),between=Array.from({length:n+1},(_,j)=>({h:old.h,velocity:Float64Array.from(old.velocity,(v,k)=>v+(next.velocity[k]-v)*j/n)}));for(const p of particles){for(let j=0;j<n;j++){const q=sampler.advance(p.r,between[j],between[j+1],dt/n,p.cell);p.r=q.r;p.cell=q.cell}p.history.push(p.r);if(p.history.length>15)p.history.shift()}}
function paintTrails(){const position=[],color=[];for(const {history:h} of particles)for(let i=1;i<h.length;i++){if(Math.hypot(...h[i].map((x,k)=>x-h[i-1][k]))<1e-7)continue;const t=i/(h.length-1);position.push(...toScene(h[i-1],1.034),...toScene(h[i],1.034));color.push(.08*t,.45*t,.67*t,.25*t,.8*t,.95*t)}fill(trails,position,color);trails.visible=$('trails').checked;return position.length/6}

// ---------------------------------------------------------------- the place that was clicked
function inspect(){
 marker.visible=!!selection;if(!selection){const hint=document.createElement('div');hint.className='metric';hint.textContent='Click the globe to read the model at any place.';$('sample-readout').replaceChildren(hint);return}
 const q=sampler.inspect(frame,selection,config.omega,ref.axis);marker.position.set(...toScene(mesh.cells[q.cell].center,1.04));
 metrics($('sample-readout'),[['Where you clicked',placeName(q.lat,q.lon,1)],['Wind speed',q.speed.toFixed(2)+' m/s'],['Blows toward',towards(q.direction)],['Depth of the layer',whole(q.h)+' m'],['Turning (vorticity)',sci(derived.zeta[q.cell],1)+' s⁻¹'],['Spreading (divergence)',sci(derived.divergence[q.cell],1)+' s⁻¹'],['Coriolis parameter',sci(q.coriolis,1)+' s⁻¹'],['Potential vorticity',sci(derived.pv[q.cell],1)+' m⁻¹ s⁻¹']]);
}

// ---------------------------------------------------------------- one moment
const exactDepth=(r,t)=>config.kind==='pulse'?NaN:config.kind==='wave'?config.H+config.A*r[2]*Math.cos(Math.sqrt(2*G*config.H)/R*t):ref.at(r).h;
const small=v=>v>=1?whole(v):v.toFixed(2),speed=v=>v.toFixed(v<1&&v>0?3:1);
function views(){const turning=config.fast/R*6;return {
 wind:['Wind speed',config.fast,i=>Math.hypot(...vector(i)),'0 m/s','Wind speed',small(config.fast)+' m/s or more'],
 height:['How thick the layer of air is',config.thick,i=>frame.h[i]-config.H,small(config.thick)+' m thinner, or more','Compared with the average',small(config.thick)+' m thicker, or more'],
 pressure:['Pressure in the layer',config.thick,i=>frame.h[i]-config.H,'−'+small(config.thick*G)+' m²/s²','Geopotential, compared with the average','+'+small(config.thick*G)+' m²/s²'],
 error:['Where the model is wrong',config.wrong,i=>frame.h[i]-exactDepth(mesh.cells[i].center,frame.time),small(config.wrong)+' m too thin','Model minus exact answer',small(config.wrong)+' m too thick'],
 vorticity:['How the air turns',turning,i=>derived.zeta[i],'Clockwise, '+sci(turning,1)+' s⁻¹','Relative vorticity','Counterclockwise, '+sci(turning,1)+' s⁻¹'],
 divergence:['Where the air gathers and spreads',turning,i=>derived.divergence[i],'Gathers, '+sci(turning,1)+' s⁻¹','Divergence','Spreads, '+sci(turning,1)+' s⁻¹'],
 pv:['Potential vorticity',(2*Math.abs(config.omega)+turning)/config.H,i=>derived.pv[i],'−'+sci((2*Math.abs(config.omega)+turning)/config.H,1),'Spin of the air and the Earth, for each meter of depth (m⁻¹ s⁻¹)','+'+sci((2*Math.abs(config.omega)+turning)/config.H,1)],
 mesh:['Wind speed in each cell of the grid',config.fast,i=>Math.hypot(...vector(i)),'0 m/s','Wind speed',small(config.fast)+' m/s or more']}}
function story(off){
 const hours=whole(frame.time/HOUR),end=frame.time>=LAST?' That is the end of the two days.':'';
 if(config.kind==='pulse')return !frame.steps?`The layer is ${whole(frame.maxH-config.H)} m thicker in one place, off West Africa. Nothing moves yet. Press Play to let it go.`:'The thicker air spreads out as a wave. The turning Earth bends the wind to the right in the north and to the left in the south.'+end;
 if(config.kind==='wave')return (!frame.steps?'A gentle wave, 30 cm high, swings between north and south on an Earth that does not turn. Press Play to start it.':`The wave swings between north and south. After ${hours} hours the model is off by ${(100*off).toFixed(1)}%.`)+end;
 return (!frame.steps?'The wind and the pressure balance each other, so nothing should change. Press Play to put the model to the test.':`Nothing should change here. After ${hours} hours the model is off by ${(100*off).toFixed(2)}%.`)+end;
}
function paint(){
 derived=diagEngine(frame,config.omega,ref.axis);const mode=$('mode').value,[title,scale,value,low,name,high]=views()[mode],two=mode!=='wind'&&mode!=='mesh';let error=0,norm=0;
 for(const [i,c] of mesh.cells.entries()){const e=frame.h[i]-exactDepth(c.center,frame.time);if(!Number.isFinite(e))break;error+=e*e*c.area;norm+=(exactDepth(c.center,0)-config.H)**2*c.area}
 const off=config.kind==='pulse'?null:Math.sqrt(error/norm);field.set(mesh.cells.map((_,i)=>value(i)),{scale,two,cells:mode==='mesh'});
 const arrowCount=paintArrows(),trailSegments=paintTrails(),streamSegments=paintLines(),licPixels=paintTexture();inspect();
 $('overlay').textContent=title;$('legend').style.background=rampCss(two?TWO_SIDED:LOW_HIGH);$('legend-low').textContent=low;$('legend-title').textContent=name;$('legend-high').textContent=high;
 $('hud-time').textContent=(frame.time/HOUR).toFixed(1)+' h';$('hud-speed').textContent=speed(frame.maxSpeed)+' m/s';$('hud-depth').textContent=signed(frame.maxH-config.H,config.kind==='wave'?2:0)+' m';$('story').textContent=story(off);
 checks($('metrics'),[['Cells in the grid',whole(mesh.cells.length)],['Steps so far',whole(frame.steps)],['Depth, least and most',`${whole(frame.minH)} and ${whole(frame.maxH)} m`],['Air gained or lost',sci(frame.massError,1)],['Energy gained or lost',signed(100*frame.energyChange,4)+'%'],['Change in spin around the axis',signed(100*frame.relativeAxialMomentumDrift,5)+'%'],['Strongest turning',sci(derived.maxZeta,1)+' s⁻¹'],['Potential enstrophy',sci(derived.enstrophy,1)],['Off from the exact answer',off===null?'None is known':(100*off).toFixed(3)+'%']]);
 stats={time:frame.time,cells:mesh.cells.length,order:solver.order,massError:frame.massError,energyChange:frame.energyChange,axialDrift:frame.relativeAxialMomentumDrift,maxSpeed:frame.maxSpeed,mode,arrows:arrowCount,trailSegments,streamSegments,licPixels,peakVorticity:derived.maxZeta,enstrophy:derived.enstrophy,experiment:config.kind,thicknessError:off,minH:frame.minH};stage.render();
}

// ---------------------------------------------------------------- controls
function pause(){clearInterval(timer);timer=null;$('play').textContent='Play';$('play').setAttribute('aria-pressed','false')}
function home(){config.kind==='pulse'?stage.view(-Math.PI/2,.08):stage.view(-.36,.18)}
function reset(){
 pause();const kind=$('experiment').value,axis=kind==='tilt'?[1,2,3]:[0,0,1];mesh=sphericalMesh(Number($('level').value));ref=sphericalReference({axis});
 config={kind,axis,H:ref.H,omega:OMEGA,thick:Math.abs(ref.B),fast:50,wrong:Math.abs(ref.B)*.02};let initial=r=>ref.at(r);
 if(kind==='pulse'){Object.assign(config,{H:3000,thick:40,fast:5,wrong:1});initial=r=>({h:config.H+120*Math.exp(-(Math.acos(Math.max(-1,Math.min(1,r[0])))**2)/.12),velocity:[0,0,0]})}
 if(kind==='wave'){Object.assign(config,{H:3000,omega:0,A:.3,thick:.3,fast:.02,wrong:.03});initial=r=>({h:config.H+config.A*r[2],velocity:[0,0,0]})}
 $('mode').querySelector('option[value="error"]').disabled=kind==='pulse';if(kind==='pulse'&&$('mode').value==='error')$('mode').value='height';
 solver=sphericalMomentum({mesh,g:G,H:config.H,omega:config.omega,axis,order:Number($('scheme').value),initial});frame=solver.diagnostics();$('status').textContent='';
 field?.dispose();field=createFieldMesh(THREE,mesh);group.add(field.object);sampler=flowSampler(mesh);streamEngine=streamlineField(mesh,sampler);diagEngine=jetDiagnostics(mesh);resetTexture();selection=null;
 particles=streamEngine.seeds(420).map(r=>({r,cell:sampler.nearest(r),history:[r]}));home();paint();
}
function step(){if(frame.time>=LAST){pause();return}try{const old=frame;frame=solver.advance(Math.min(HOUR,LAST-frame.time));moveParticles(old,frame);paint()}catch(e){pause();$('status').textContent=e.message}}
for(const id of ['experiment','level','scheme'])$(id).onchange=reset;$('mode').onchange=paint;$('vectors').onchange=()=>{arrows.visible=$('vectors').checked;stage.render()};$('trails').onchange=()=>{trails.visible=$('trails').checked;stage.render()};$('streamlines').onchange=()=>{stats.streamSegments=paintLines();stage.render()};$('lic').onchange=()=>{stats.licPixels=paintTexture();stage.render()};
$('step').onclick=step;$('reset').onclick=reset;$('focus').onclick=home;$('zoom-in').onclick=()=>stage.zoom(-.1);
$('play').onclick=()=>{if(timer){pause();return}if(frame.time>=LAST)reset();$('play').textContent='Pause';$('play').setAttribute('aria-pressed','true');timer=setInterval(step,500)};
$('export').onclick=()=>{const rows=['cell,x,y,z,area_m2,time_s,experiment,order,axis_x,axis_y,axis_z,omega_rad_s,reference_depth_m,depth_m,ux_m_s,uy_m_s,uz_m_s,relative_vorticity_s-1,divergence_s-1,pv_m-1_s-1,exact_depth_m'];mesh.cells.forEach((c,i)=>{const e=exactDepth(c.center,frame.time);rows.push([i,...c.center,c.area,frame.time,config.kind,solver.order,...ref.axis,config.omega,config.H,frame.h[i],...vector(i),derived.zeta[i],derived.divergence[i],derived.pv[i],Number.isFinite(e)?e:''].join(','))});saveCsv('hive-spherical-fluid.csv',rows)};
window.__prognosticStats=()=>({...stats,webgl:stage.webgl,cameraDistance:stage.camera.position.z,aspect:stage.camera.aspect,zoom:stage.at.zoom,selectedCell:selection?sampler.nearest(selection):null});reset();
