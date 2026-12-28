import {chapterCount,countProgress,WALL_HEIGHT,HUMAN_HEIGHT} from './jericho-model.mjs';
import {createClock,clamp} from '/science/lab-core/runtime.mjs';
import {mountEvidence} from '/science/lab-core/evidence.mjs';
const $=id=>document.getElementById(id),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
mountEvidence($('jr-evidence'),{schema:1,id:'jericho',title:'The walls of Jericho',components:[
 {name:'Scriptural narrative',kind:'illustrative',description:'Joshua 2 and 6 are the textual basis; the counting activity uses the stated six days and seventh day.',limits:['Neither a surveyed city plan nor wall dimensions are provided in Joshua.']},
 {name:'Archaeological context',kind:'observation',description:'UNESCO documents many occupation phases, including Neolithic construction and Bronze Age fortification remains at Tell es-Sultan.',limits:['These remains represent different periods; the lesson does not assign a particular layer to Joshua.']},
 {name:'City, scale and change',kind:'illustrative',description:'The city geometry, wall height, dwellings, palms and figures are original teaching illustrations. The change in wall pose is prescribed.',limits:['Not an archaeological reconstruction, structural engineering calculation, or acoustic or seismic explanation of the miracle.']}
],sources:[{label:'Joshua 2 · Scribe',url:'https://scribe.codex-hive.com/#josh.2.1'},{label:'Joshua 6 · Scribe',url:'https://scribe.codex-hive.com/#josh.6.1'},{label:'UNESCO · Ancient Jericho',url:'https://whc.unesco.org/en/list/1687/'}]});
let day=1,fraction=0,playing=false,paused=false,collapse=0,wallGoal=0,view='aerial',part='wall',light='dawn',world=null,failed=false;
const stage=$('jr-stage'),canvas=$('jr-canvas'),poster=$('jr-poster');
const details={wall:'The illustrative wall combines a broad stone base with upper mudbrick courses. The model is not an excavated section.',house:'Flat-roofed dwellings illustrate a possible building form. This model does not identify any actual house or claim that an individual lived there.',brick:'Mudbrick is earth shaped into blocks and dried. This hologram shows a generic stacked arrangement, not a measured Jericho brick sample.'};
const pressed=(attr,value)=>document.querySelectorAll('[data-'+attr+']').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[attr]===String(value))));
for(let i=0;i<13;i++)$('jr-count').append(document.createElement('span'));
function renderUI(){
 const d=chapterCount(day),total=countProgress(day,fraction),today=total-d.before;
 $('jr-play').textContent=reduced?'Count this day':fraction===1?'Replay march':'Start march';
 $('jr-watch').hidden=!world||view==='inspect'||wallGoal===1;
 $('jr-watch').textContent=playing?'Pause march':paused?'Resume march':fraction===1?'Replay march':'Play march';
 $('jr-laps').max=d.today;$('jr-laps').value=fraction*d.today;$('jr-laps-value').textContent=Number((fraction*d.today).toFixed(2))+' / '+d.today;
 $('jr-count').setAttribute('aria-label',total+' of 13 circuits completed');[...$('jr-count').children].forEach((e,i)=>e.classList.toggle('done',i<total));
 $('jr-play').disabled=playing;$('jr-pause').disabled=!playing&&!paused;$('jr-pause').textContent=paused?'Resume':'Pause';$('jr-pause').setAttribute('aria-pressed',String(paused));
 $('jr-before').setAttribute('aria-pressed',String(wallGoal===0));$('jr-after').setAttribute('aria-pressed',String(wallGoal===1));
 $('jr-status').textContent=(failed?'3D unavailable · static illustration · ':'')+(view==='inspect'?'Holographic '+part+' · illustrative':wallGoal?'Wall illustration: '+(collapse===1?'fallen':'changing'):'Walls standing · day '+day+' · '+total+'/13 counted');
 $('jr-scene-title').textContent=view==='inspect'?'Inspect the '+(part==='wall'?'wall layers':part):wallGoal?'The walls fall':'Jericho before the walls fell';
 $('jr-verse').textContent=wallGoal?'Joshua 6:20':day===7?'Joshua 6:15':'Joshua 6:3–5';
 $('jr-ref').textContent=wallGoal?'Joshua 6:20':day===7?'Joshua 6:15':'Joshua 6:3–5';
 $('jr-heading').textContent=wallGoal?'The walls fall':day===7?'The seventh day':'Trust through waiting';
 $('jr-reading').textContent=wallGoal?'Scripture describes the walls falling. The picture shows an illustrative change, not a scientific explanation.':day===7?'The text records seven circuits on this day. How many are described across all seven days?':'Read how long the people waited. What would patience and obedience look like in our own lives?';
 $('jr-scribe').href='https://scribe.codex-hive.com/#josh.6.'+(wallGoal?'20':day===7?'15':'3');
}
function draw(){if(world)try{world.update(collapse,fraction*chapterCount(day).today,playing||paused||fraction>0)}catch(e){fallback(e)}}
function selectView(v){view=v;pressed('view',v);$('jr-walk').hidden=v!=='ground';$('jr-inspector').hidden=v!=='inspect';$('jr-zoom-in').disabled=$('jr-zoom-out').disabled=!world||v==='ground';if(world){if(v==='inspect')world.setPart(part);else world.setView(v)}renderUI()}
function chooseDay(n){day=n;fraction=0;playing=paused=false;wallGoal=collapse=0;pressed('day',n);renderUI();draw();clock.sync()}
function wallChoice(goal){playing=paused=false;wallGoal=goal;if(reduced||!world)collapse=goal;if(view==='inspect')selectView('aerial');renderUI();draw();clock.sync()}
function fallback(err){if(failed)return;failed=true;console.warn('Jericho 3D unavailable; study and counting remain active',err);world?.dispose();world=null;canvas.hidden=true;poster.hidden=false;$('jr-mode').textContent='Static illustration';for(const b of document.querySelectorAll('[data-view],[data-light]'))b.disabled=true;for(const id of ['jr-back','jr-forward','jr-zoom-in','jr-zoom-out'])$(id).disabled=true;collapse=wallGoal;renderUI();clock.sync()}
const clock=createClock({enabled:()=>playing||(!paused&&Math.abs(collapse-wallGoal)>1e-5),minInterval:.035,maxStep:.15,step(dt){if(playing){fraction=Math.min(1,fraction+dt/(chapterCount(day).today*12));draw();if(fraction===1)playing=false}if(collapse!==wallGoal&&!paused){let old=collapse;collapse=clamp(collapse+Math.sign(wallGoal-collapse)*dt*.47,0,1);if(collapse!==old)draw()}renderUI()}});
document.addEventListener('visibilitychange',()=>clock.sync());
document.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>chooseDay(Number(b.dataset.day))));
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>selectView(b.dataset.view)));
document.querySelectorAll('[data-part]').forEach(b=>b.addEventListener('click',()=>{part=b.dataset.part;pressed('part',part);$('jr-part-text').textContent=details[part];world?.setPart(part);renderUI()}));
document.querySelectorAll('[data-light]').forEach(b=>b.addEventListener('click',()=>{light=b.dataset.light;pressed('light',light);world?.setLight(light)}));
$('jr-laps').addEventListener('input',e=>{playing=paused=false;fraction=Number(e.target.value)/chapterCount(day).today;if(view==='inspect')selectView('aerial');draw();renderUI();clock.sync()});
function startMarch(animate){
 if(animate&&world){
  selectView('aerial');
  if(!stage.classList.contains('jr-expanded'))stage.scrollIntoView({block:'center',behavior:'instant'});
 }
 if(view==='inspect')selectView('aerial');if(wallGoal){wallGoal=collapse=0};if(fraction===1)fraction=0;paused=false;if(!animate){fraction=1;playing=false}else playing=true;draw();renderUI();clock.sync()
}
$('jr-play').addEventListener('click',()=>startMarch(!reduced));
$('jr-watch').addEventListener('click',()=>{
 if(playing||paused)$('jr-pause').click();else startMarch(true);
});
$('jr-pause').addEventListener('click',()=>{paused=!paused;playing=!paused;renderUI();clock.sync()});
$('jr-reset').addEventListener('click',()=>{selectView('aerial');chooseDay(1)});
$('jr-before').addEventListener('click',()=>wallChoice(0));$('jr-after').addEventListener('click',()=>wallChoice(1));
$('jr-back').addEventListener('click',()=>world?.step(-1));$('jr-forward').addEventListener('click',()=>world?.step(1));
$('jr-zoom-in').addEventListener('click',()=>world?.magnify(.82));$('jr-zoom-out').addEventListener('click',()=>world?.magnify(1.22));
function expand(on){stage.classList.toggle('jr-expanded',on);$('jr-expand').setAttribute('aria-pressed',String(on));$('jr-expand').textContent=on?'Exit expanded view':'Expand view';requestAnimationFrame(()=>world?.render())}
$('jr-expand').addEventListener('click',()=>expand(!stage.classList.contains('jr-expanded')));document.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false)});
addEventListener('resize',()=>world?.render());if('ResizeObserver'in window)new ResizeObserver(()=>world?.render()).observe(stage);
$('jr-ratio').textContent=(WALL_HEIGHT/HUMAN_HEIGHT).toFixed(1)+'×';renderUI();
import('./jericho-world.mjs?v=3').then(m=>{canvas.hidden=false;try{world=m.createWorld(canvas,()=>fallback('context lost'));poster.hidden=true;$('jr-mode').textContent='3D model · not a photograph';world.setLight(light);selectView(view);draw();clock.sync()}catch(e){fallback(e)}}).catch(fallback);
