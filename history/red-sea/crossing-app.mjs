import {opening,advance,dryWidth,maxDepth,volume,xAt,LENGTH,BASE,N} from './crossing-model.mjs';
import {createClock,clamp} from '/science/lab-core/runtime.mjs';
import {mountEvidence} from '/science/lab-core/evidence.mjs';
const $=id=>document.getElementById(id);
const chapterData=[
 ['Stand still','14:13–14','14.13','Moses tells the people not to fear and to see the salvation of the LORD.'],
 ['The pillar','14:19–20','14.19','The pillar of cloud moves behind Israel, separating the camps.'],
 ['The east wind','14:21','14.21','The LORD causes the sea to go back by a strong east wind all night. The model prescribes the opening.'],
 ['Crossing on dry ground','14:22','14.22','Israel enters the sea on dry ground, with water to their right and left.'],
 ['The waters return','14:26–28','14.26','The waters return. In the model, gravity now moves the water back into the dry path.'],
 ['The song of deliverance','15:1–2','15.1','Israel sings to the LORD for deliverance. What does it mean to remember what God has done?']
];
const evidence={schema:1,id:'red-sea',title:'Crossing the Red Sea',components:[
 {name:'Prescribed opening',kind:'illustrative',description:'An imposed central depression moves the displaced water into adjacent shoulders, conserving water volume per metre of modeled length.',limits:['No wind-stress or miracle mechanism is solved. Dimensions are invented teaching parameters.']},
 {name:'Gravity-driven return',kind:'numerical',description:'The flat-bed one-dimensional shallow-water equations are advanced by a conservative Rusanov finite-volume flux with reflective boundaries and a CFL-limited step.',limits:['No longitudinal flow, bed slope, nonhydrostatic or breaking-wave physics; no archaeological inference. Closed ends reflect waves.']},
 {name:'3D atmosphere and surface detail',kind:'illustrative',description:'Academy’s spectral wave engine, foam relaxation and optical extinction supply visual surface variation. Sky, terrain, crowd and camera are illustrative.',limits:['The spectral detail is not a solution of the wall dynamics; appearance does not determine the historical setting.']}
],sources:[{label:'Exodus 14 · Scribe',url:'https://scribe.codex-hive.com/#exod.14.1'},{label:'Exodus 15 · Scribe',url:'https://scribe.codex-hive.com/#exod.15.1'},{label:'Scripture Atlas · Exodus journey',url:'https://atlas.codex-hive.com/exodus.html'}]};
mountEvidence($('rs-evidence'),evidence);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let s=opening(0),part=0,chapter=0,t=0,progress=0,activity='idle',paused=false,world=null,view='shore',light='night',lastFrame=-1,worldFailed=false;
const stage=$('rs-stage'),canvas=$('rs-canvas'),poster=$('rs-poster'),profile=$('rs-profile'),ctx=profile.getContext('2d');
const initialVolume=LENGTH*BASE;
const buttons=(attr,value)=>document.querySelectorAll('[data-'+attr+']').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[attr]===String(value))));
function chart(){
 if(!ctx)return;const w=profile.width,h=profile.height,l=52,r=w-16,top=18,base=h-36,ceiling=Math.max(32,Math.ceil(maxDepth(s)/8)*8);
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#101c29';ctx.fillRect(0,0,w,h);ctx.font='16px system-ui';ctx.textAlign='right';ctx.textBaseline='middle';ctx.lineWidth=1;
 for(let d=0;d<=ceiling;d+=8){const y=base-(base-top)*d/ceiling;ctx.strokeStyle='#446173';ctx.globalAlpha=.45;ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(r,y);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle='#c3d2db';ctx.fillText(d+' m',l-7,y)}
 const point=i=>[l+(xAt(i)+LENGTH/2)/LENGTH*(r-l),base-s.h[i]/ceiling*(base-top)];
 ctx.beginPath();ctx.moveTo(l,base);ctx.lineTo(l,point(0)[1]);for(let i=0;i<N;i++)ctx.lineTo(...point(i));ctx.lineTo(r,point(N-1)[1]);ctx.lineTo(r,base);ctx.closePath();
 const water=ctx.createLinearGradient(0,top,0,base);water.addColorStop(0,'#64c9d2');water.addColorStop(1,'#176188');ctx.fillStyle=water;ctx.fill();
 ctx.strokeStyle='#8ce5ea';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(l,point(0)[1]);for(let i=0;i<N;i++)ctx.lineTo(...point(i));ctx.lineTo(r,point(N-1)[1]);ctx.stroke();
 ctx.strokeStyle='#c59e5e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(l,base);ctx.lineTo(r,base);ctx.stroke();
 ctx.textAlign='center';ctx.fillStyle='#c3d2db';ctx.fillText('−120 m',l+15,base+22);ctx.fillText('0',l+(r-l)/2,base+22);ctx.fillText('+120 m',r-26,base+22);
 const width=dryWidth(s);if(width>0){const mid=(l+r)/2,half=width/LENGTH*(r-l)/2;ctx.strokeStyle='#ffd36b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(mid-half,base-4);ctx.lineTo(mid+half,base-4);ctx.stroke();ctx.fillStyle='#ffd36b';ctx.fillText(width.toFixed(0)+' m dry',mid,base-16)}
 profile.setAttribute('aria-label','Model cross-section. Dry width '+width.toFixed(1)+' metres; peak depth '+maxDepth(s).toFixed(1)+' metres.');
}
function setView(v){if(v==='walk'&&(!world||dryWidth(s)<18))return;view=v;buttons('view',v);$('rs-steps').hidden=v!=='walk';world?.setView(v);world?.render()}
function update(){
 const dry=dryWidth(s),max=maxDepth(s),vol=volume(s);
 $('rs-part').value=Math.round(part*100);$('rs-part-value').textContent=Math.round(part*100)+'%';
 $('rs-dry').textContent=dry.toFixed(1)+' m';$('rs-peak').textContent=max.toFixed(1)+' m';$('rs-volume').textContent=vol.toLocaleString('en-US',{maximumFractionDigits:1})+' m³/m';$('rs-error').textContent=((vol-initialVolume)/initialVolume*100).toFixed(3).replace('-0.000','0.000')+'%';
 $('rs-walk').disabled=!world||dry<18;if(view==='walk'&&dry<18)setView('shore');
 $('rs-release').disabled=activity==='returning'||(part===0&&s.time===0);
 $('rs-play').disabled=activity==='opening'||(part===1&&activity!=='returning');
 $('rs-pause').textContent=paused?'Resume':'Pause';$('rs-pause').setAttribute('aria-pressed',String(paused));
 $('rs-action-note').textContent=activity==='returning'?'Gravity-driven return · '+s.time.toFixed(1)+' model seconds.':activity==='opening'?'Prescribed separation · volume conserved.':'Opening is prescribed; release solves a simplified gravity-driven return.';
 $('rs-scene-status').textContent=(world?'':worldFailed?'3D unavailable · live profile below. ':'3D loading · ')+(activity==='returning'?'Water returning':dry>0?'Dry path · '+dry.toFixed(1)+' m':part>0?'The path is forming':'Water covers the seabed');
 chart();if(world)try{world.update(s,t,chapter,progress)}catch(err){fallback(err)}
}
function reading(index){
 chapter=index;buttons('chapter',index);const [title,ref,link,body]=chapterData[index];$('rs-reading-title').textContent=title;$('rs-reading-ref').textContent='Exodus '+ref;$('rs-reading').textContent=body;$('rs-scribe').href='https://scribe.codex-hive.com/#exod.'+link;$('rs-verse').textContent='Exodus '+ref;$('rs-scene-title').textContent=title;
}
function choose(index){
 reading(index);paused=false;progress=0;
 if(index===0||index===1){part=0;s=opening(0);activity='idle';setLight('night');setView('shore')}
 if(index===2){part=0;s=opening(0);activity=reduced?'idle':'opening';if(reduced){part=1;s=opening(1)}setLight('night');setView('aerial')}
 if(index===3){part=1;s=opening(1);activity='crossing';progress=reduced?1:0;setLight('dawn');setView('shore')}
 if(index===4){part=1;s=opening(1);activity='returning';if(reduced)paused=true;setLight('dawn');setView('aerial')}
 if(index===5){part=0;s=opening(0);activity='idle';progress=1;setLight('day');setView('shore')}
 update();clock.sync()
}
function setLight(v){light=v;buttons('light',v);world?.setLight(v)}
function fallback(err){if(worldFailed)return;worldFailed=true;console.warn('Red Sea 3D unavailable; keeping numerical lesson active',err);world?.dispose();world=null;canvas.hidden=true;poster.hidden=false;$('rs-mode').textContent='Illustration · live profile below';$('rs-walk').disabled=true;setView('shore');update()}
const clock=createClock({enabled:()=>!paused&&(world!==null&&!reduced||activity!=='idle'),minInterval:.08,maxStep:.12,step(dt){
 t+=dt;
 if(activity==='opening'){part=Math.min(1,part+dt*.19);s=opening(part);if(part===1)activity='idle'}
 else if(activity==='returning'){s=advance(s,dt);part=clamp(dryWidth(s)/dryWidth(opening(1)),0,1);if(s.time>=45){activity='idle';part=0}}
 else if(activity==='crossing'){progress=Math.min(1,progress+dt*.035);if(progress===1)activity='idle'}
 update();
}});
document.addEventListener('visibilitychange',()=>clock.sync());
document.querySelectorAll('[data-chapter]').forEach(b=>b.addEventListener('click',()=>choose(Number(b.dataset.chapter))));
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
document.querySelectorAll('[data-light]').forEach(b=>b.addEventListener('click',()=>{setLight(b.dataset.light);update()}));
$('rs-part').addEventListener('input',e=>{activity='idle';part=Number(e.target.value)/100;s=opening(part);update();clock.sync()});
$('rs-play').addEventListener('click',()=>{reading(2);if(activity==='returning'){s=opening(part)}activity='opening';paused=false;if(reduced){part=1;s=opening(1);activity='idle'}update();clock.sync()});
$('rs-release').addEventListener('click',()=>{reading(4);activity='returning';paused=false;setView('aerial');update();clock.sync()});
$('rs-pause').addEventListener('click',()=>{paused=!paused;update();clock.sync()});
$('rs-reset').addEventListener('click',()=>choose(0));
$('rs-forward').addEventListener('click',()=>world?.walk(1));$('rs-back').addEventListener('click',()=>world?.walk(-1));
canvas.addEventListener('keydown',e=>{if(view==='walk'&&['w','s','W','S'].includes(e.key)){e.preventDefault();world?.walk(e.key.toLowerCase()==='w'?1:-1)}});
function expand(value){stage.classList.toggle('rs-expanded',value);$('rs-expand').setAttribute('aria-pressed',String(value));$('rs-expand').textContent=value?'Exit expanded view':'Expand view';requestAnimationFrame(()=>world?.render())}
$('rs-expand').addEventListener('click',()=>expand(!stage.classList.contains('rs-expanded')));document.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false)});
addEventListener('resize',()=>world?.render());if('ResizeObserver'in window)new ResizeObserver(()=>world?.render()).observe(stage);
reading(0);update();
import('./crossing-world.mjs').then(m=>{
 if(worldFailed)return;canvas.hidden=false;
 try{world=m.createWorld(canvas,()=>fallback('context lost'));poster.hidden=true;$('rs-mode').textContent='3D model · not a photograph';setLight(light);setView(view);update();clock.sync()}catch(err){fallback(err)}
}).catch(fallback);
