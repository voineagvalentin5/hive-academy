// Two layers: two shallow layers of fluid that press on each other on a turning sphere. Every color, line and number comes from the solver.
import * as THREE from '/tour/vendor/build/three.module.js';
import {handheld,researchEarth} from './globe-render-budget.mjs';
import {sphericalMesh} from './spherical-mesh.mjs';
import {sphericalTwoLayer} from './two-layer-spherical.mjs';
import {flowSampler} from './flow-inspector.mjs';
import {streamlineField} from './streamline-field.mjs';
import {createWindLines,runWindLines} from './wind-lines.mjs';
import {createGlobeStage,toScene} from './globe-stage.mjs';
import {createFieldMesh} from './field-mesh.mjs';
import {placeName,whole,metrics,checks,saveCsv} from './globe-text.mjs';
import {LOW_HIGH,TWO_SIDED,rampCss} from '../lab-core/ramp.mjs';
import {sci,signed} from '../lab-core/format.mjs';
const $=id=>document.getElementById(id),host=$('view'),H=4000,HOUR=3600,LAST=12*HOUR,UPPER=0,LOWER=1,THICK=40,OPEN=new THREE.Vector3(.74,-.5,.45).normalize(),opened=r=>r[0]*OPEN.x+r[2]*OPEN.y-r[1]*OPEN.z;
const stage=createGlobeStage(THREE,{host,canvas:$('globe'),onPick:r=>{selection=r;inspect();stage.render()},onFail:()=>{$('status').textContent='The 3D globe needs WebGL. The model and the CSV file still work.'}});
researchEarth(THREE,stage.group,()=>stage.drawNext());
// one set of lines for each layer, drawn just above the layer it belongs to
const windLines=[UPPER,LOWER].map(l=>{const w=createWindLines(THREE,{radius:1,order:l===UPPER?6:4});stage.group.add(w.object);return w}),syncLines=runWindLines({host,lines:windLines,draw:stage.render});
const marker=new THREE.Mesh(new THREE.SphereGeometry(.016,16,12),new THREE.MeshBasicMaterial({color:0xffdf8a}));marker.visible=false;stage.group.add(marker);
let mesh,solver,frame,engine,sampler,layers=[],selection=null,initialMean,stats={},timer=null;
function layerFrame(l){const n=mesh.cells.length,p=(2+3*l)*n;return {h:frame.state.slice(l*n,(l+1)*n).map(x=>H+x),velocity:frame.state.subarray(p,p+3*n),time:frame.time}}
const speedAt=(q,i)=>Math.hypot(...q.velocity.subarray(3*i,3*i+3));
function inspect(){
 marker.visible=!!selection;if(!selection){const hint=document.createElement('div');hint.className='metric';hint.textContent='Click the globe to compare the two layers at any place.';$('sample').replaceChildren(hint);return}
 const i=sampler.nearest(selection),c=mesh.cells[i].center,a=layerFrame(UPPER),b=layerFrame(LOWER);marker.position.set(...toScene(c,stage.at.extent+.02));
 metrics($('sample'),[['Where you clicked',placeName(Math.asin(c[2])*180/Math.PI,Math.atan2(c[1],c[0])*180/Math.PI,1)],['Upper depth',a.h[i].toFixed(1)+' m'],['Upper wind',speedAt(a,i).toFixed(2)+' m/s'],['Lower depth',b.h[i].toFixed(1)+' m'],['Lower wind',speedAt(b,i).toFixed(2)+' m/s']]);
}
const START={pulse:'In one place, off West Africa, the upper layer starts 60 m thicker and the lower layer 30 m thinner. Press Play to let them go.',cross:'The two layers start with winds that blow in different directions. Press Play to see how they press on each other.',rest:'Both layers are level and still. Press Play: a good model must leave them that way.'},THEN={pulse:'The thick patch sinks and spreads, and the air in both layers starts to move. Each layer feels the weight of the other.',cross:'Each layer changes the pressure in the other, so neither wind stays as it was.',rest:'Nothing moves, as it should be.'};
function paint(){
 const n=mesh.cells.length,display=$('display').value,wind=$('field').value==='wind',both=display==='stack'||display==='cutaway',kind=$('preset').value,info=[],fast={pulse:.6,cross:6,rest:1}[kind],most=wind?fast:THICK;let segments=0;
 for(const l of [UPPER,LOWER]){
  const q=layerFrame(l),visible=both||display===(l===UPPER?'upper':'lower'),radius=both?(l===UPPER?1.19:1.055):1.02,cut=display==='cutaway'?(l===UPPER?.02:.55):2,layer=layers[l];
  layer.set(Float64Array.from({length:n},(_,i)=>wind?speedAt(q,i):q.h[i]-H),{scale:most,two:!wind});layer.surface.scale.setScalar(radius);layer.uniforms.cut.value=cut;layer.uniforms.open.value.copy(OPEN);layer.uniforms.glass.value=both?.8:0;layer.uniforms.solid.value=display==='stack'&&l===UPPER?.55:.9;layer.object.visible=visible;
  const traces=visible&&$('lines').checked?engine.seeds(handheld?120:260).map(seed=>{const p=engine.trace(q,seed,{steps:26,minSpeed:fast*.03}),end=p.findIndex(x=>opened(x.r)>cut);return end<0?p:p.slice(0,end)}):[];segments+=windLines[l].set(traces,fast);windLines[l].object.scale.setScalar(radius+.009);windLines[l].object.visible=visible;
  info.push({layer:l,visible,radius,maxSpeed:Math.max(...Array.from({length:n},(_,i)=>speedAt(q,i))),maxAnomaly:Math.max(...q.h.map(x=>Math.abs(x-H)))});
 }
 stage.at.extent=both?1.22:1.05;syncLines();const hours=(frame.time/HOUR).toFixed(1)+' h',name=both?'both layers':display==='upper'?'the upper layer':'the lower layer';
 $('legend').style.background=rampCss(wind?LOW_HIGH:TWO_SIDED);$('low').textContent=wind?'0 m/s':THICK+' m thinner, or more';$('field-label').textContent=wind?'Wind speed':'Compared with the start of 4,000 m';$('high').textContent=wind?most+' m/s or more':THICK+' m thicker, or more';
 $('hud').textContent=(wind?'Wind in ':'How thick ')+name+(wind?'':both?' are':' is');$('stamp').textContent=hours+' of 12 h';$('story').textContent=(frame.steps?THEN:START)[kind]+(both&&!frame.steps?' The gap between the layers is drawn far larger than it is.':'');
 metrics($('now'),[['Time',hours],['Fastest upper wind',info[UPPER].maxSpeed.toFixed(2)+' m/s'],['Fastest lower wind',info[LOWER].maxSpeed.toFixed(2)+' m/s']]);
 checks($('metrics'),[['Cells in the grid',whole(n)],['Steps so far',whole(frame.steps)],['Least depth',frame.minDepth.map(x=>whole(x)).join(' and ')+' m'],['Air gained or lost',sci(Math.max(...frame.meanThicknessAnomaly.map((x,i)=>Math.abs(x-initialMean[i])/H)),1)],['Energy gained or lost',signed(100*frame.energyDrift,5)+'%'],['Wind out of the surface',sci(frame.maxRadial,1)+' m/s']]);
 stats={time:frame.time,cells:n,energyDrift:frame.energyDrift,meanThicknessChange:frame.meanThicknessAnomaly.map((x,i)=>x-initialMean[i]),minDepth:frame.minDepth,maxRadial:frame.maxRadial,display,field:$('field').value,layers:info,segments};inspect();stage.render();
}
function pause(){clearInterval(timer);timer=null;$('play').textContent='Play';$('play').setAttribute('aria-pressed','false')}
function reset(){
 pause();try{mesh=sphericalMesh(Number($('level').value));const kind=$('preset').value,initial=r=>{if(kind==='rest')return {a:0,b:0,u:[0,0,0],v:[0,0,0]};if(kind==='cross')return {a:20*r[0],b:-15*r[1],u:[-5*r[1],5*r[0],0],v:[0,-3*r[2],3*r[1]]};const d=Math.exp(-(Math.acos(Math.max(-1,Math.min(1,r[0])))**2)/.12);return {a:60*d,b:-30*d,u:[0,0,0],v:[0,0,0]}};
 solver=sphericalTwoLayer({mesh,initial});frame=solver.diagnostics();initialMean=frame.meanThicknessAnomaly.slice();sampler=flowSampler(mesh);engine=streamlineField(mesh,sampler);selection=null;for(const o of layers)o.dispose();layers=[UPPER,LOWER].map(l=>{const o=createFieldMesh(THREE,mesh,{order:l===UPPER?5:3});stage.group.add(o.object);return o});
 if(stage.webgl)$('status').textContent='';$('step').disabled=$('play').disabled=false;paint()}catch(e){$('status').textContent=e.message}
}
function step(){if(frame.time>=LAST){pause();return}try{frame=solver.advance(Math.min(HOUR,LAST-frame.time));paint();if(frame.time>=LAST){pause();$('step').disabled=$('play').disabled=true;$('status').textContent='The run ends after 12 hours. Press Start again for a new one.'}}catch(e){pause();$('status').textContent='The model stopped: '+e.message;$('step').disabled=$('play').disabled=true}}
$('step').onclick=step;$('play').onclick=()=>{if(timer){pause();return}$('play').textContent='Pause';$('play').setAttribute('aria-pressed','true');timer=setInterval(step,700)};$('reset').onclick=reset;for(const id of ['preset','level'])$(id).onchange=reset;for(const id of ['display','field','lines'])$(id).onchange=paint;
const home=()=>stage.view(-Math.PI/2,.1);$('fit').onclick=home;$('zoom').onclick=()=>stage.zoom(-.1);
$('export').onclick=()=>{const a=layerFrame(UPPER),b=layerFrame(LOWER),rows=['cell,x,y,z,area_m2,time_s,upper_depth_m,lower_depth_m,upper_ux,upper_uy,upper_uz,lower_ux,lower_uy,lower_uz'];mesh.cells.forEach((c,i)=>rows.push([i,...c.center,c.area,frame.time,a.h[i],b.h[i],...a.velocity.subarray(3*i,3*i+3),...b.velocity.subarray(3*i,3*i+3)].join(',')));saveCsv('hive-coupled-sphere.csv',rows)};
window.__coupledSphereStats=()=>({...stats,webgl:stage.webgl,selectedCell:selection?sampler.nearest(selection):null});reset();home();
