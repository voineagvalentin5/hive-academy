import * as THREE from 'three';
import {cloudParcel} from './cloud-parcel.mjs';
import {createCloudSky} from './cloud-sky.mjs';
import {bindOrbit,orbitStep} from '../lab-core/runtime.mjs';
import {mountEvidence} from '../lab-core/evidence.mjs';
const $=id=>document.getElementById(id),canvas=$('cloud-view'),marks=$('cloud-marks'),small=matchMedia('(max-width:760px)').matches;
const N=256,bytes=new Uint8Array(N*4),profile=new THREE.DataTexture(bytes,N,1,THREE.RGBAFormat);profile.minFilter=profile.magFilter=THREE.LinearFilter;profile.needsUpdate=true;
const sky=createCloudSky(THREE,canvas,{small,profile}),VIEW={yaw:.55,pitch:-.135};
let {yaw,pitch}=VIEW,stats=null,settle=0;

// the height scale, the cloud base, the lift height and the rising air, drawn over the picture at the cloud's own distance
const NS='http://www.w3.org/2000/svg',km=v=>(v*1000).toLocaleString('en-US',{maximumFractionDigits:0})+' m';
function mark(tag,attrs,words){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,typeof v==='number'?v.toFixed(1):v);if(words)e.textContent=words;marks.append(e);return e}
function paintMarks(){
  if(!stats)return;marks.replaceChildren();const {width}=sky.size(),phone=width<560,far=phone?2.05:3.55,left=Math.max(14,sky.at(-far,1.5).x),post=z=>({x:left,y:sky.at(0,z).y}),top=stats.top/1000,base=stats.base===null?null:stats.base/1000;
  mark('path',{class:'post',d:[0,1,2,3,4].map((z,i)=>{const p=post(z);return (i?'L':'M')+p.x.toFixed(1)+' '+p.y.toFixed(1)}).join('')});
  for(let z=0;z<=4;z+=.5){const p=post(z),whole=z%1===0;mark('line',{class:'post',x1:p.x,x2:p.x+(whole?9:5),y1:p.y,y2:p.y});if(whole)mark('text',{class:'scale',x:p.x+14,y:p.y+4.5},z+' km')}
  const upTo=stats.cloud?base:top;for(const [i,x] of [-.55,0,.55].entries()){const a=sky.at(x,.03),b=sky.at(x,Math.max(.12,upTo*(i===1?.94:.86)));mark('path',{class:'rise',d:`M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`});mark('path',{class:'head',d:`M${(b.x-5).toFixed(1)} ${(b.y+6).toFixed(1)}l5 -7l5 7`})}
  const line=(z,cls,words,below)=>{const a=post(z),b={x:Math.min(width-14,sky.at(far,1.5).x),y:a.y};mark('line',{class:cls,x1:a.x,x2:b.x,y1:a.y,y2:b.y});mark('text',{class:cls,x:b.x,y:b.y+(below?19:-9),'text-anchor':'end'},words)};
  line(top,'lift',stats.cloud||base!==null?'Lifted to '+km(top):'Lifted to '+km(top)+': no cloud yet');if(base!==null&&base<=top)line(base,'base','Cloud base '+km(base),true);
}
function draw(quick){if(sky.draw({yaw,pitch},quick))paintMarks()}
function moving(){draw(true);clearTimeout(settle);settle=setTimeout(()=>draw(),160)}
function reset(){({yaw,pitch}=VIEW);draw()}
function update(){
  const T0=Number($('temperature').value)+273.15,rh=Number($('humidity').value)/100,top=Number($('top').value),radius=Number($('droplet').value),retained=Number($('retained').value)/100,a=cloudParcel({T0,rh,top,radius,retained});
  const max=Math.max(1e-9,...a.rows.map(r=>r.lwc));let j=0;
  for(let i=0;i<N;i++){const z=4000*i/(N-1);while(j+1<a.rows.length&&a.rows[j+1].z<z)j++;const l=a.rows[j],r=a.rows[Math.min(j+1,a.rows.length-1)],v=z>top?0:l.lwc+(r.lwc-l.lwc)*(r.z===l.z?0:(z-l.z)/(r.z-l.z));bytes[4*i]=Math.round(255*Math.max(0,Math.min(1,v/max)));bytes[4*i+3]=255}
  profile.needsUpdate=true;const cloud=a.base!==null&&a.end.LWP>0;sky.set({base:(a.base??top)/1000,top:top/1000,present:cloud,drop:radius,peak:max*1000});
  for(const [id,value] of [['temperature',(T0-273.15).toFixed(0)+' °C'],['humidity',Math.round(rh*100)+'%'],['top',top.toLocaleString('en-US')+' m'],['droplet',radius+' µm'],['retained',Math.round(retained*100)+'%']])$(id+'-out').textContent=value;
  const pairs=[['Cloud base',a.base===null?'Not reached':Math.round(a.base).toLocaleString('en-US')+' m'],['Parcel temperature',(a.end.T-273.15).toFixed(1).replace('-','−')+' °C'],['Liquid water path',a.end.LWP.toFixed(3)+' kg/m²'],['Optical depth',a.end.tau.toFixed(2)],['Direct beam fraction',a.directTransmission.toExponential(2)]],host=$('metrics');
  host.replaceChildren(...pairs.map(([k,v])=>{const d=document.createElement('div'),l=document.createElement('span'),b=document.createElement('strong');d.className='metric';l.textContent=k;b.textContent=v;d.append(l,b);return d}));
  $('warning').textContent=a.liquidOnly?'Warm-liquid approximation.':'Subfreezing parcel: supercooled-liquid approximation; ice processes excluded.';
  stats={base:a.base,top,LWP:a.end.LWP,tau:a.end.tau,cloud,liquidOnly:a.liquidOnly};moving();stats.triangles=sky.renderer.info.render.triangles;
}
for(const id of ['temperature','humidity','top','droplet','retained'])$(id).addEventListener('input',update);$('reset').onclick=reset;
bindOrbit(canvas,{move:(dx,dy)=>{({yaw,pitch}=orbitStep({yaw,pitch},dx,dy,{minPitch:-.18,maxPitch:.75}));moving()},reset});new ResizeObserver(()=>draw()).observe(canvas);
mountEvidence($('evidence'),{schema:1,id:'cloud-parcel',title:'Moist parcel',components:[{name:'Parcel thermodynamics',kind:'numerical',description:'Dry Poisson ascent and saturated pseudoadiabatic pressure-coordinate integration.',limits:['Prescribed standard pressure, no dynamics, entrainment or precipitation.','Condensate retention is a diagnostic; not a self-consistent reversible moist adiabat.']},{name:'Optical thickness',kind:'analytical',description:'Constant effective radius and vertically integrated diagnostic liquid water path.',limits:['Direct unscattered beam only; not total transmitted diffuse light.']},{name:'Cloud morphology',kind:'illustrative',description:'Ray-marched envelope and noise modulated by calculated vertical condensate.',limits:['Display opacity and lighting compressed; cloud shape is not simulated fluid dynamics.']}],sources:[{label:'Cloud radiative properties and adiabatic profiles',url:'https://journals.ametsoc.org/view/journals/atsc/57/6/1520-0469_2000_057_0803_rpoblc_2.0.co_2.xml'},{label:'Cloud liquid water profiles and optical depth',url:'https://amt.copernicus.org/articles/16/3531/2023/'}]});
update();window.__cloudStats=()=>({...stats,yaw,pitch});
