import {windModel} from './wind-reference.mjs';
import {niceTicks} from '../lab-core/line-chart.mjs';
import {createClock,clamp} from '../lab-core/runtime.mjs';
import {mountEvidence} from '../lab-core/evidence.mjs';
const $=id=>document.getElementById(id),svg=$('track'),NS='http://www.w3.org/2000/svg',controls=['latitude','gradient','drag','time'],HOURS=12;
// wind and path gold, then the three pushes; every arrow also carries its name
const WIND='#cf8f33',PRESSURE='#d8607c',SPIN='#1fa2bf',DRAG='#8f7ff0',INK='#ece8e1',SOFT='#b9b4ab',QUIET='#9d988f',WELL='#0e0f13';
let stats,playing=false,globe=null;
const signed=(v,d)=>v.toFixed(d).replace(/^-(0\.?0*)$/,'$1').replace('-','−');
const ruler=document.createElement('canvas').getContext('2d'),wide=(text,weight=500,size=13)=>{ruler.font=weight+' '+size+'px Inter,system-ui,sans-serif';return ruler.measureText(text).width};
function el(tag,attrs={},value='',to=svg){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(value)e.textContent=value;to.append(e);return e}
function text(x,y,value,attrs={}){return el('text',{x,y,'font-size':13,fill:SOFT,...attrs},value)}
function arrow(x,y,dx,dy,color,width=3){const n=Math.hypot(dx,dy);if(n<4)return false;const a=Math.atan2(dy,dx),h=Math.min(12,n*.6),bx=x+dx-h*.8*Math.cos(a),by=y+dy-h*.8*Math.sin(a),px=x+dx,py=y+dy,w=h*.52;
 const shape={d:'M'+x+' '+y+' L'+bx+' '+by,fill:'none','stroke-linecap':'round'},tip='M'+px+' '+py+' L'+(px-h*Math.cos(a)+w*Math.sin(a))+' '+(py-h*Math.sin(a)-w*Math.cos(a))+' L'+(px-h*Math.cos(a)-w*Math.sin(a))+' '+(py-h*Math.sin(a)+w*Math.cos(a))+' Z';
 el('path',{...shape,stroke:WELL,'stroke-width':width+4});el('path',{d:tip,fill:WELL,stroke:WELL,'stroke-width':4,'stroke-linejoin':'round'});el('path',{...shape,stroke:color,'stroke-width':width});el('path',{d:tip,fill:color});return true}

function draw(m,r,path,active,{gradient,time}){
 const W=Math.round(svg.clientWidth);if(!W)return;const small=W<560,H=small?400:Math.round(clamp(W*.56,430,560)),mx=small?64:112,top=small?78:84,low=small?76:92;svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.style.height=H+'px';svg.replaceChildren();
 const xs=path.map(p=>p.x),ys=path.map(p=>p.y),x0=Math.min(0,...xs),x1=Math.max(0,...xs),y0=Math.min(0,...ys),y1=Math.max(0,...ys),scale=Math.min((W-2*mx)/Math.max(x1-x0,60000),(H-top-low)/Math.max(y1-y0,60000)),X=x=>W/2+(x-(x0+x1)/2)*scale,Y=y=>(top+H-low)/2-(y-(y0+y1)/2)*scale;
 // pressure falls toward the east: lighter where it is higher, one line for every round step
 const defs=el('defs'),grad=el('linearGradient',{id:'air-pressure'},'',defs);el('stop',{offset:0,'stop-color':gradient?'#333b46':'#20252d'},'',grad);el('stop',{offset:1,'stop-color':gradient?'#0f1217':'#20252d'},'',grad);el('rect',{width:W,height:H,rx:12,fill:'url(#air-pressure)'});
 if(gradient){const span=W/scale*gradient/1e5,step=niceTicks(0,span,small?5:9).step,digits=Math.max(0,-Math.floor(Math.log10(step)+1e-9)),half=Math.ceil(span/step);for(let i=-half;i<=half;i++){const x=X(-i*step*1e5/gradient);if(x<26||x>W-26)continue;el('line',{x1:x,x2:x,y1:54,y2:H-14,stroke:'rgba(255,255,255,'+(i?.13:.24)+')'});text(x,45,i?(i>0?'+':'−')+Math.abs(i*step).toFixed(digits):'0',{'text-anchor':'middle','font-size':12,fill:QUIET})}
  text(16,25,'High pressure',{fill:INK,'font-weight':600});text(W-16,25,'Low pressure',{fill:INK,'font-weight':600,'text-anchor':'end'});if(!small)text(W/2,25,'Pressure compared with the start, in hPa',{'text-anchor':'middle','font-size':12.5})}
 else text(W/2,25,'The same pressure everywhere',{fill:INK,'font-weight':600,'text-anchor':'middle'});
 const line=(points,attrs)=>el('path',{d:points.map((p,i)=>(i?'L':'M')+X(p.x).toFixed(1)+' '+Y(p.y).toFixed(1)).join(' '),fill:'none','stroke-linejoin':'round','stroke-linecap':'round',...attrs});
 line(path,{stroke:'#c9cfd6','stroke-opacity':.55,'stroke-width':1.5,'stroke-dasharray':'2 6'});line(active,{stroke:WELL,'stroke-width':8});line(active,{stroke:WIND,'stroke-width':4});
 for(let hour=1;hour<=HOURS;hour++){const p=m.at(hour*3600);el('circle',{cx:X(p.x),cy:Y(p.y),r:hour<=time?3:2.2,fill:hour<=time?'#ffe2a6':'#c9cfd6'})}
 const sx=X(0),sy=Y(0),px=X(r.x),py=Y(r.y);el('circle',{cx:sx,cy:sy,r:5,fill:WELL,stroke:'#c9cfd6','stroke-width':2});if(Math.hypot(px-sx,py-sy)>30||!r.speed)text(sx-11,sy+4,'Start',{'text-anchor':'end'});
 // the pushes on the parcel share one scale; the wind arrow has its own
 const force=[['Pressure',r.pressure,PRESSURE],['Earth’s spin',r.coriolis,SPIN],['Drag',r.friction,DRAG]],most=Math.max(1e-9,...path.flatMap(p=>[p.pressure,p.coriolis,p.friction].map(v=>Math.hypot(...v)))),fast=Math.max(1,...path.map(p=>p.speed)),long=small?62:116,placed=[];
 function name(label,dx,dy){const n=Math.hypot(dx,dy),w=wide(label,600)+12,bw=w/2,ux=dx/n,uy=dy/n;let cx=clamp(px+dx+ux*(bw+6),bw+6,W-bw-6),cy=clamp(py+dy+uy*16,64,H-22);for(let turn=0;turn<6;turn++){const hit=placed.find(b=>Math.abs(b.x-cx)<b.w+bw+2&&Math.abs(b.y-cy)<21);if(!hit)break;cy=clamp(hit.y+(cy>=hit.y?22:-22),64,H-22)}placed.push({x:cx,y:cy,w:bw});return {label,cx,cy,bw}}
 const labels=[];for(const [label,v,color] of force){const dx=v[0]/most*long,dy=-v[1]/most*long;if(arrow(px,py,dx,dy,color))labels.push(name(label,dx,dy))}
 const wx=r.u/fast*long,wy=-r.v/fast*long;if(arrow(px,py,wx,wy,'#ffd98c',4))labels.push(name('Wind',wx,wy));
 for(const {label,cx,cy,bw} of labels){el('rect',{x:cx-bw,y:cy-11,width:2*bw,height:21,rx:6,fill:'rgba(14,15,19,.72)'});text(cx,cy+4.5,label,{'text-anchor':'middle','font-weight':600,fill:INK})}
 el('circle',{cx:px,cy:py,r:7,fill:'#ffd98c',stroke:WELL,'stroke-width':2.5});
 const unit=niceTicks(0,(small?110:170)/scale/1000,1.2).step,bar=unit*1000*scale,by=H-22;el('path',{d:'M16 '+(by-5)+' V'+by+' H'+(16+bar)+' V'+(by-5),fill:'none',stroke:INK,'stroke-width':1.5});text(16+bar/2,by-9,unit.toLocaleString('en-US')+' km',{'text-anchor':'middle',fill:INK});
 text(W-24,H-20,'N',{'text-anchor':'middle',fill:INK,'font-weight':600});el('path',{d:'M'+(W-24)+' '+(H-62)+' l6 14 l-6 -3.5 l-6 3.5 Z',fill:INK});el('line',{x1:W-24,x2:W-24,y1:H-53,y2:H-36,stroke:INK,'stroke-width':1.5});
}
function story({latitude,gradient,drag,time},r){
 const turn=latitude>0?'to its right':'to its left',where=latitude?Math.abs(latitude)+'° '+(latitude>0?'north':'south'):'On the equator';$('story-title').textContent=where;
 if(!gradient)return 'The pressure is the same everywhere, so nothing starts the air moving.';
 const push=latitude?'The air sets off toward low pressure, and Earth’s spin keeps pushing it '+turn+'.':'The sideways push from Earth’s spin is zero here, so the air heads straight for low pressure.',angle=Math.abs(Math.atan2(r.v,r.u))*180/Math.PI;
 const now=time?' After '+time.toFixed(1)+' hours it moves at '+r.speed.toFixed(1)+' m/s'+(latitude?', '+angle.toFixed(0)+'° off the straight way there.':'.'):' Press Play to set it going.';
 return push+now+(drag&&latitude?' Drag slows it, and that lets it drift toward low pressure.':'');
}
function update(){const latitude=+$('latitude').value,gradient=+$('gradient').value,drag=+$('drag').value,time=+$('time').value,m=windModel({latitude,gradientX:-gradient*.001,drag:drag*1e-5}),r=m.at(time*3600),path=Array.from({length:161},(_,i)=>m.at(HOURS*3600*i/160)),active=Array.from({length:161},(_,i)=>m.at(time*3600*i/160));
 $('latitude-out').textContent=latitude?Math.abs(latitude)+'° '+(latitude>0?'N':'S'):'0°';$('gradient-out').textContent=gradient.toFixed(1)+' hPa / 100 km';$('drag-out').textContent=drag.toFixed(1)+' × 10⁻⁵ s⁻¹';$('time-out').textContent=time.toFixed(1)+' h';
 draw(m,r,path,active,{gradient,time});$('story').textContent=story({latitude,gradient,drag,time},r);if(globe&&latitude!==stats?.latitude)globe.set(latitude);
 for(const b of document.querySelectorAll('[data-case]'))b.setAttribute('aria-pressed',String(b.dataset.case===[latitude,gradient,drag].join()));
 const rows=[['Wind speed',r.speed.toFixed(2)+' m/s'],['Toward east / north',signed(r.u,1)+' / '+signed(r.v,1)+' m/s'],['Distance from the start',(Math.hypot(r.x,r.y)/1000).toFixed(1)+' km'],['Speed when the pushes balance',m.equilibrium?Math.hypot(m.equilibrium.u,m.equilibrium.v).toFixed(2)+' m/s':'No single value'],['One full loop (inertial period)',m.inertialPeriod?(m.inertialPeriod/3600).toFixed(2)+' h':'Never'],['Coriolis parameter, per second',(m.f*1e4).toFixed(3).replace('-','−')+' × 10⁻⁴']];
 const host=$('metrics');host.replaceChildren();for(const [k,v] of rows){const d=document.createElement('div'),l=document.createElement('small'),b=document.createElement('strong');d.className='metric';l.textContent=k;b.textContent=v;d.append(l,b);host.append(d)}stats={...r,latitude,gradient,drag,f:m.f,equilibrium:m.equilibrium};
}
const clock=createClock({enabled:()=>playing,minInterval:.03,maxStep:.1,step:dt=>{const t=Math.min(HOURS,+$('time').value+dt*1.6);$('time').value=t.toFixed(2);if(t>=HOURS)play(false);update()}});
function play(on){playing=on;if(on&&+$('time').value>=HOURS)$('time').value=0;$('play').setAttribute('aria-pressed',String(on));$('play').textContent=on?'Pause':'Play 12 hours';clock.sync();update()}
$('time').step='.01';controls.forEach(id=>$(id).addEventListener('input',()=>{if(id==='time'&&playing)play(false);update()}));$('play').onclick=()=>play(!playing);
for(const b of document.querySelectorAll('[data-case]'))b.onclick=()=>{b.dataset.case.split(',').forEach((v,i)=>$(controls[i]).value=v);update()};
$('reset').onclick=()=>{['45','1','0','6'].forEach((v,i)=>$(controls[i]).value=v);play(false)};mountEvidence($('evidence'),{schema:1,id:'wind-reference',title:'Local wind dynamics',components:[{name:'Rotating parcel',kind:'analytical',description:'Exact constant-coefficient solution of horizontal pressure acceleration, Coriolis and linear drag; fixed latitude, density 1.225 kg/m³.',limits:['Local f-plane only; no evolving pressure field, curvature, vertical motion, nonlinear advection or turbulent boundary layer.','Long trajectories near the equator or over large distances are mathematical extrapolations, not geographically accurate forecasts.']}],sources:[{label:'NOAA: Pressure and wind',url:'https://www.weather.gov/source/zhu/ZHU_Training_Page/winds/pressure_winds/Pressure.htm'}]});update();window.__windStats=()=>stats;
let width=svg.clientWidth;new ResizeObserver(()=>{if(svg.clientWidth!==width){width=svg.clientWidth;update()}}).observe(svg);
import('./wind-globe.mjs').then(({createWindGlobe})=>{globe=createWindGlobe($('globe'));globe.set(stats.latitude)}).catch(()=>{$('globe').hidden=true});
