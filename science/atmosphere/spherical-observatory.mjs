// Global transport: a patch of dye in a steady made-up wind. The exact answer is known, so the model can be checked at every step.
import * as THREE from '/tour/vendor/build/three.module.js';
import {handheld,researchEarth} from './globe-render-budget.mjs';
import {sphericalMesh,sphericalTransport} from './spherical-mesh.mjs';
import {sphericalReference} from './spherical-reference.mjs';
import {streamlineField} from './streamline-field.mjs';
import {createWindLines,runWindLines} from './wind-lines.mjs';
import {createGlobeStage} from './globe-stage.mjs';
import {createFieldMesh} from './field-mesh.mjs';
import {metrics,checks,saveCsv} from './globe-text.mjs';
import {LOW_HIGH,TWO_SIDED,rampCss} from '../lab-core/ramp.mjs';
import {sci} from '../lab-core/format.mjs';
const $=id=>document.getElementById(id),host=$('view'),DAY=86400,LAST=12*DAY,center=[1,0,0],width=.5,HOME=[-1.3,.2];
const stage=createGlobeStage(THREE,{host,canvas:$('globe'),yaw:HOME[0],pitch:HOME[1],onFail:()=>{$('status').textContent='The 3D globe needs WebGL. The model and the CSV file still work.'}});
researchEarth(THREE,stage.group,()=>stage.drawNext(),()=>{$('status').textContent='The picture of the Earth did not load. The model still works.'});
const windLines=createWindLines(THREE),syncLines=runWindLines({host,lines:[windLines],draw:stage.render});stage.group.add(windLines.object);
const ROUTES={equator:[0,0,1],pole:[0,1,0],tilt:[1,2,3]},WAY={equator:'around the equator',pole:'over both poles',tilt:'around the Earth at an angle'};
const VIEWS={explore:'The dye, as the model computes it',exact:'The dye, by the exact answer',error:'Where the model is wrong',mesh:'The dye in each cell of the grid'};
let mesh,solver,ref,frame,field,timer=null,stats;
function paint(){
 const mode=$('mode').value,shown=new Float64Array(mesh.cells.length);let err=0,norm=0;
 mesh.cells.forEach((c,i)=>{const exact=ref.tracer(c.center,frame.time,{center,width}),v=frame.values[i],e=v-exact;err+=e*e*c.area;norm+=exact*exact*c.area;shown[i]=mode==='error'?e:mode==='exact'?exact:v});
 const off=Math.sqrt(err/norm),days=frame.time/DAY,two=mode==='error',left=Math.round(frame.max*100);field.set(shown,{scale:two?.5:1,two,cells:mode==='mesh'});
 $('overlay').textContent=VIEWS[mode];$('stamp').textContent=`Day ${days.toFixed(2)} of 12`;$('legend').style.background=rampCss(two?TWO_SIDED:LOW_HIGH);
 $('legend-low').textContent=two?'0.5 too little':'0, no dye';$('legend-title').textContent=two?'Model minus exact answer':'Amount of dye';$('legend-high').textContent=two?'0.5 too much':'1, full strength';
 $('story').textContent=!frame.steps?`Press Play. The wind carries the dye ${WAY[$('axis').value]}, once in 12 days.`:(frame.time>=LAST?'The dye is back where it started. ':'')+`The strongest dye is now ${left}% of full strength. In the exact answer nothing spreads, so the center of the patch stays at 100%. `+(solver.scheme==='donor'?'This simple method smears the dye quickly.':'The model smears it a little as it goes.');
 metrics($('metrics'),[['Time',days.toFixed(2)+' days'],['Strongest dye',left+'%'],['Off from the exact answer',(100*off).toFixed(1)+'%']]);
 checks($('checks'),[['Cells in the grid',mesh.cells.length.toLocaleString('en-US')],['Steps so far',frame.steps.toLocaleString('en-US')],['Dye gained or lost',sci(frame.massError,1)],['Speed of the wind',ref.U.toFixed(1)+' m/s']]);
 stats={time:frame.time,cells:mesh.cells.length,scheme:solver.scheme,massError:frame.massError,error:off,peak:frame.max,mode};stage.render();
}
function pause(){clearInterval(timer);timer=null;$('play').textContent='Play';$('play').setAttribute('aria-pressed','false')}
function drawWind(){const on=$('lines').checked,wind=streamlineField(mesh,{nearest:()=>0,sample:(f,r)=>({cell:0,velocity:ref.at(r).velocity})});windLines.set(on?wind.seeds(handheld?90:190).map(seed=>wind.trace(null,seed,{steps:34,minSpeed:2})):[],ref.U);windLines.object.visible=on;syncLines();stage.render()}
function reset(){pause();const axis=ROUTES[$('axis').value];mesh=sphericalMesh(Number($('level').value));ref=sphericalReference({axis});solver=sphericalTransport({mesh,axis,U:ref.U,initial:r=>ref.tracer(r,0,{center,width}),scheme:$('scheme').value});frame=solver.diagnostics();field?.dispose();field=createFieldMesh(THREE,mesh);stage.group.add(field.object);$('status').textContent='';paint();drawWind()}
function step(){if(frame.time>=LAST){pause();return}try{frame=solver.advance(Math.min(DAY/4,LAST-frame.time));paint()}catch(e){pause();$('status').textContent=e.message}}
for(const id of ['axis','level','scheme'])$(id).onchange=reset;$('mode').onchange=paint;$('lines').onchange=drawWind;$('step').onclick=step;$('reset').onclick=reset;
$('play').onclick=()=>{if(timer){pause();return}if(frame.time>=LAST)reset();$('play').textContent='Pause';$('play').setAttribute('aria-pressed','true');timer=setInterval(step,300)};
$('export').onclick=()=>{const rows=['cell,x,y,z,area_m2,time_s,scheme,axis_x,axis_y,axis_z,U_m_s,tracer,exact'];mesh.cells.forEach((c,i)=>rows.push([i,...c.center,c.area,frame.time,solver.scheme,...ref.axis,ref.U,frame.values[i],ref.tracer(c.center,frame.time,{center,width})].join(',')));saveCsv('hive-spherical-transport.csv',rows)};
$('fit').onclick=()=>stage.view(...HOME);$('zoom-in').onclick=()=>stage.zoom(-.1);
window.__sphericalStats=()=>({...stats,webgl:stage.webgl});reset();
