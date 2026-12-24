import {historyStops as past,historyDepths,sources} from './history.js'
import * as T from './three.js'
import {district} from './world.js'
const $=s=>document.getElementById(s),doc=document,body=doc.body,PI=Math.PI,clamp=T.MathUtils.clamp,V=(...a)=>new T.Vector3(...a);
const paths={fire:'M12 2C17 8 8 9 16 13c3-1 3-4 3-4s5 10-3 13C4 26 1 14 8 9c-1 5 2 5 2 5s4-4 2-12z',pin:'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13 M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 5q6 7 0 14',vr:'M2 7Q2 5 5 5h14q3 0 3 3v8q0 4-6 2l-3-3h-2l-3 3q-6 2-6-2zM8 11h-1m10 0h-1',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6 3V6',walk:'M14 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M5 12l3-4 5-1 3 5h4m-8-4-2 7 5 3v4m-5-7-5 7',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',river:'M2 7q3-3 7 0t7 0q3-3 6 0M2 12q3-3 7 0t7 0q3-3 6 0M2 17q3-3 7 0t7 0q3-3 6 0',grain:'M12 22V8m0 1Q7 5 12 2q5 3 0 7M12 14Q5 14 5 8q7 1 7 6Q19 14 19 8q-7 1-7 6 M12 20Q5 20 5 14q7 1 7 6Q19 20 19 14q-7 1-7 6',house:'M2 11l10-8 10 8m-17-2v12h5v-7h4v7h5V9',tablet:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M7 8h10M7 12h10M7 16h6',temple:'M2 21v-4h3v-4h3V6h8v7h3v4h3v4zM6 6h12M12 13V9M5 17h14M8 13h8',check:'M4 12l5 5L20 6'};
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>';
doc.querySelectorAll('i').forEach(e=>e.innerHTML=icon(e.dataset.i))
const canvas=doc.createElement('canvas'),ctx=canvas.getContext('webgl2',{antialias:true,alpha:false,xrCompatible:false});
if(!ctx){$('loading').innerText='This district needs WebGL 2. Enable graphics acceleration and reopen it in a current browser.';throw Error('WebGL 2 unavailable')}
const R=new T.WebGLRenderer({canvas,context:ctx,antialias:true}),S=new T.Scene(),C=new T.PerspectiveCamera(46,1,.045,220),rig=new T.Group();
$('scene').append(canvas);S.add(rig);rig.add(C);R.xr.enabled=true;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.12;
// A small procedural lighting environment supplies reflections without a network asset.
const envScene=new T.Scene();envScene.background=new T.Color('#9aaab6');
for(let [x,y,z,w,h,col] of [[0,10,0,25,25,'#f4e5d0'],[-12,2,0,18,8,'#d8b985'],[12,4,0,16,12,'#aec9e0']]){let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:col,side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);envScene.add(m)}
let pmrem=new T.PMREMGenerator(R);S.environment=pmrem.fromScene(envScene,.12).texture;S.environmentIntensity=.45;pmrem.dispose();
let sun=new T.DirectionalLight('#fff0d9',3.2),ambient=new T.HemisphereLight('#dbe7f0','#685540',1.15);
sun.position.set(-32,48,20);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-41,right:41,top:40,bottom:-40,near:1,far:139});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00026;sun.shadow.normalBias=.025;
S.add(sun,ambient);S.fog=new T.FogExp2('#bec6cb',.0035);
let sky=new T.Mesh(new T.SphereGeometry(174,32,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{warm:{value:0}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d; uniform float warm;
void main(){vec3 n=normalize(d);float h=clamp(n.y*1.8,0.,1.);float dusk=clamp(warm,0.,1.),night=clamp(warm-1.,0.,1.);
vec3 day=mix(vec3(.78,.78,.73),vec3(.22,.45,.65),pow(h,.58));vec3 evening=mix(vec3(.75,.44,.27),vec3(.12,.2,.34),pow(h,.58));vec3 c=mix(mix(day,evening,dusk),mix(vec3(.055,.075,.13),vec3(.014,.025,.065),h),night);
float a=distance(n,normalize(vec3(-.68,.5,.25)));c+=vec3(1.,.79,.48)*(.12*exp(-a*7.)+1.-smoothstep(.025,.029,a))*(1.-night);
vec2 star=floor(n.xz/max(.15,n.y)*300.);float v=fract(sin(dot(star,vec2(12.9898,78.233)))*43758.5453);c+=vec3(.6,.72,1.)*step(.9994,v)*smoothstep(.1,.6,n.y)*night;gl_FragColor=vec4(c,1.);}`}));
S.add(sky);let world=district(S);
const stops=[["Royal court", "temple", [-16, 5, -11], [-16, 8, 1], [-16, 2, -13], "Four trainees receive one bowl each for ten days. How many bowls are served?", ["14 bowls", "40 bowls", "10 bowls"], 1, "4 × 10 = 40 bowls. This serving count is an invented practice problem.", "This is a teaching reconstruction. Room plans, objects and practice quantities are illustrative."], ["Fiery furnace", "fire", [16, 7, -12], [16, 4.4, -3], [16, 2.5, -14], "The king sees four figures after three men were thrown in. What is the increase?", ["One figure", "Three figures", "Seven figures"], 0, "4 − 3 = 1. Daniel 3:24–25 contrasts three men with four figures.", "This is a teaching reconstruction. Room plans, objects and practice quantities are illustrative."], ["Feast hall", "tablet", [16, 6, 7], [16, 8, 24], [16, 2.8, 8], "A model banquet has five settings on each side of a table. How many settings are there?", ["5 settings", "10 settings", "25 settings"], 1, "5 × 2 = 10. The model table has invented proportions and quantities.", "This is a teaching reconstruction. Room plans, objects and practice quantities are illustrative."], ["Lions’ den", "house", [-16, 4, 13], [-13, 14, 29], [-16, 1, 13], "Daniel prayed three times a day. Across a thirty-day period, how many occasions would that be?", ["10", "33", "90"], 2, "3 × 30 = 90. This multiplies the prayer frequency by the decree’s duration.", "This is a teaching reconstruction. Room plans, objects and practice quantities are illustrative."], ["Prayer chamber", "book", [0, 6, -29], [0, 9, -14], [0, 2, -29], "Seventy groups of seven contain how many units?", ["77", "490", "700"], 1, "70 × 7 = 490. Arithmetic alone does not determine prophetic dates.", "This is a teaching reconstruction. Room plans, objects and practice quantities are illustrative."]];
let done=[],level=0,marks=[],n=-1,mode='map',yaw=.12,dist=62,pitch=.65,look=V(0,2,-10),theta=0,tilt=0,pos=V(-11,1.65,12),dest=null,keys={},stickX=0,stickY=0,panels=[],xr=false,answer='',good=false,previous='map',notice;
let historical=true;
const key=()=>historical?'daniel-babylon-history-2':'daniel-babylon-2';
function loadRecord(){done=[];try{let a=JSON.parse(localStorage.getItem(key())||'[]');if(Array.isArray(a))done=[...new Set(a.filter(x=>Number.isInteger(x)&&x>=0&&x<5))]}catch{}}
loadRecord();
const lesson=()=>historical?[...stops[n].slice(0,5),past[n].question,past[n].choices,past[n].right,past[n].why,past[n].evidence]:stops[n];
const link=k=>'<a href="'+sources[k][1]+'" target="_blank" rel="noopener">'+sources[k][0]+'</a>';
function switchRoute(value){
 if(value===historical)return;
 historical=value;loadRecord();progress();
 $('hist').setAttribute('aria-pressed',historical);$('math').setAttribute('aria-pressed',!historical);
 doc.querySelector('#intro p').textContent=historical?'Enter the court. Face the fire. Discover the faith that endured.':'Explore numbers and patterns in Daniel’s story.';
 if(xr){xrMenu();return}
 if(mode==='visit'&&n>=0)go(n);else if(!$('panel').hidden)journal();
}
$('hist').onclick=()=>switchRoute(true);$('math').onclick=()=>switchRoute(false);
const pins=stops.map(([s,k],i)=>{let b=doc.createElement('button');b.className='pin';b.title=s;b.setAttribute('aria-label',s);b.onclick=()=>go(i);$('markers').appendChild(b);return b});
function progress(){$('count').textContent=done.length+'/5';pins.forEach((b,i)=>b.innerHTML='<i>'+icon(done.includes(i)?'check':stops[i][1])+'</i><span>'+stops[i][0]+'</span>');try{localStorage.setItem(key(),JSON.stringify(done))}catch{}}
progress();
const route=document.createElement('nav');route.id='places';route.setAttribute('aria-label','Daniel story places');
['Court','Furnace','Feast','Lions','Prayer'].forEach((name,i)=>{let b=document.createElement('button');b.textContent=(i+1)+' '+name;b.onclick=()=>go(i);route.appendChild(b)});body.appendChild(route);
let mobile=()=>innerWidth<=760&&innerHeight>540;
function resize(){C.aspect=innerWidth/innerHeight;C.fov=mobile()?56:46;C.updateProjectionMatrix();R.setPixelRatio(Math.min(devicePixelRatio,mobile()?1.5:1.35));R.setSize(innerWidth,innerHeight);if(mode==='visit')frameStop();else if(mode==='map')dest=aerial()}
addEventListener('resize',resize);resize();
function say(msg){clearTimeout(notice);$('toast').innerText=msg;notice=setTimeout(()=>$('toast').innerText='',3600)}
function aerial(){
let d=dist*(mobile()?1.6:Math.max(1,1.24/C.aspect)),p=mobile()?pitch+.11:pitch;
let center=look.clone();if(mobile()){center.z+=10;center.y=1};
return [center.clone().add(V(Math.sin(yaw)*Math.cos(p),Math.sin(p),Math.cos(yaw)*Math.cos(p)).multiplyScalar(d)),center]}
function frameStop(){let s=stops[n],eye=V(...s[3]),aim=V(...s[4]);if(!xr){
let f=aim.clone().sub(eye),right=f.clone().cross(V(0,1,0)).normalize();
if(mobile()){
 eye.addScaledVector(f,-.15);
}else aim.addScaledVector(right,f.length()*.18)
dest=[eye,aim]}else teleport(n)}
let currentAim=look.clone();
function reset(){endInspect();mode='map';n=-1;yaw=.12;dist=62;pitch=.65;body.className='';$('panel').hidden=true;$('near').style.display='none';dest=aerial()}
function enterWalk(){mode='walk';n=-1;body.className='walking';$('panel').hidden=true;dest=null;pos.set(0,1.68,10);theta=-.84;tilt=-.08;if(!xr)say('Drag to look · Move with the stick or WASD · Select a place to investigate')}
function hide(){if(item){endInspect();frameStop();renderStop();return}if(xr){xrMenu();return}if(previous==='walk'){mode='walk';n=-1;body.className='walking';dest=null;$('panel').hidden=true}else reset()}
function show(html,actions){
 body.className='busy';$('near').style.display='none';$('panel').hidden=xr;$('lesson').innerHTML=html;
 $('lesson').querySelectorAll('button').forEach((b,i)=>b.onclick=actions[i]);
 $('panel').scrollTop=0;
}
const button=(s,primary=false)=>'<button '+(primary?'class="primary"':'')+'>'+s+'</button>',label=s=>'<div class="eyebrow">'+s+'</div>';
let xrRead=false;function go(i){xrRead=false;endInspect();if(mode==='map'||mode==='walk')previous=mode;mode='visit';n=i;answer='';good=false;marks=[];frameStop();renderStop()}
function respond(i){
let s=lesson();
good=i===s[7];
answer=good?s[8]:historical?past[n].hint:"Try again. Read the quantities and decide whether to multiply or subtract.";
if(good&&!done.includes(n)){done.push(n);progress()}renderStop()}
function next(){if(n<4)go(n+1);else journal()}
function renderStop(){
let s=lesson(),buttons=s[6].slice(),actions=buttons.map((_,i)=>()=>respond(i));
let clay=marks.map(m=>m===5?'●':'▸').join(' ')||'Unmarked clay';
if(xr&&historical&&!good&&!answer&&!xrRead){return board(past[n].title,past[n].story,['Examine evidence',past[n].action,'Inspect object','Journal'],[()=>{xrRead=true;renderStop()},()=>{world.toggle(n);board(past[n].title,past[n].reveal,['Back'],[()=>renderStop()])},xrInspect,xrMenu])}
if(xr){let b=good?['Continue']:buttons;return board(s[0],(answer||s[5]),[...b,'Inspect object','Field journal'],[...(good?[next]:actions),xrInspect,xrMenu])}
let html=label((historical?'History':'Math')+' · '+(n+1)+' of 5 · '+s[0])+'<h2>'+(historical?past[n].title:s[0])+'</h2>';
if(historical&&!good)html+='<p>'+past[n].story+'</p>'+link(past[n].source)+' · <a target="_blank" rel="noopener" href="https://atlas.codex-hive.com/#place-babylon">Scripture Atlas</a>';
if(historical&&!good){html+=button(past[n].action);actions.unshift(e=>{e.currentTarget.setAttribute('aria-pressed',world.toggle(n));say(past[n].reveal)});html+='<details><summary>Read the scene</summary><p>'+past[n].reveal+'</p><a target="_blank" rel="noopener" href="'+past[n].bible+'">Read chapter in Scribe</a></details>'}
if(!good)html+='<p><strong>'+s[5]+'</strong></p>';
if(answer)html+='<p role="status"><strong>'+answer+'</strong></p>';
if(good){html+=button(n===4?'Review journal':'Continue to '+stops[n+1][0],true);actions=[next];}
else html+=buttons.map(b=>button(b)).join('');
html+=button('Inspect '+names[n].toLowerCase());actions.push(inspect);html+='<details><summary>Evidence & reconstruction</summary><small>'+s[9]+'</small>'+(historical?link(past[n].source):'')+'</details>';
show(html,actions);
}
const names=["Royal court", "Fiery furnace", "Feast hall", "Lions’ den", "Prayer chamber"];
const stories=["The court, throne, table and foods are illustrative. No identified room or artifact is claimed to belong to Daniel.", "Daniel 3 places the image in the plain of Dura. This furnace is a narrative exhibit within our learning district, not a claim about its exact site or construction.", "The writing appears in English transliteration for reading. It is not a reproduction of an excavated inscription. Vessels and architecture are imagined.", "The den’s shape and location are unknown. This open-top enclosure lets learners see inside. The identity of Darius the Mede is debated.", "The window and scroll are illustrative. Chapter 6 supplies the window detail and chapter 9 supplies the prayer and prophecy. Interpretations of the seventy weeks differ."];
let item=null,turn=.64,elev=.37,range=6;
const studio=new T.Scene(),viewer=new T.PerspectiveCamera(43,1,.05,50),keyLight=new T.DirectionalLight(0xffe1c0,3),holo=new T.MeshBasicMaterial({color:0x69deff,wireframe:true,transparent:true,opacity:.38});
keyLight.position.set(3,6,4);studio.add(keyLight,new T.HemisphereLight(0xfff6eb,0xaabadd,1.8));studio.background=new T.Color('#091829');studio.environment=S.environment;studio.environmentIntensity=.7;
function endInspect(){if(!item)return;studio.remove(item);item.traverse(o=>{if(o.isInstancedMesh)o.dispose()});item=null;studio.overrideMaterial=null}
function inspect(){
item=world.exhibit(n);studio.add(item);turn=n===0?1.1:.55;elev=n===3?1.12:.33;range=mobile()?11:6;
show(label('Object study')+'<h2>'+names[n]+'</h2><p>'+stories[n]+'</p><small>Drag to rotate. Scroll or pinch to zoom.</small>'+button('Hologram')+button('Turn left')+button('Turn right')+button('Return to investigation',true),[e=>{studio.overrideMaterial=studio.overrideMaterial?null:holo;e.currentTarget.textContent=studio.overrideMaterial?'Solid model':'Hologram'},()=>turn-=.46,()=>turn+=.46,hide])
}
function drawStudy(){
viewer.aspect=innerWidth/innerHeight;viewer.position.set(Math.sin(turn)*Math.cos(elev),Math.sin(elev),Math.cos(turn)*Math.cos(elev)).multiplyScalar(range);viewer.lookAt(0,0,0);viewer.setViewOffset(innerWidth,innerHeight,mobile()?0:innerWidth*.15,mobile()?innerHeight*.205:0,innerWidth,innerHeight);R.render(studio,viewer)
}
function mark(v){marks.push(v);if(marks.length>10)marks.shift();answer='';renderStop()}
const mathDepths=[["Count", "Four people for ten days. How many daily servings?", "Forty, if each person receives one serving daily."], ["Subtract", "How many more figures does the king see?", "One more. Four compared with three."], ["Multiply", "Five places on two sides?", "Ten places. These are model quantities."], ["Apply", "Three prayer times daily across thirty days?", "Ninety occasions as an arithmetic exercise."], ["Group", "What is seventy times seven?", "Four hundred ninety units."], ["Evaluate", "Does arithmetic alone establish a prophetic date?", "No. An interpretation must also establish what the units, starting point and events mean."]];
function study(i=0){
 let depths=historical?historyDepths:mathDepths;let [name,q,a]=depths[i];
 show(label('Learning depth · '+(i+1)+' / 6')+'<h2>'+name+'</h2><p>'+q+'</p><details><summary>Compare your thinking</summary><p>'+a+'</p></details>'+button(i<5?'Next depth':'Back to journal',true)+depths.map(([title],j)=>button((i===j?'✓ ':'')+title)).join(''),[()=>i<5?study(i+1):journal(),...depths.map((_,j)=>()=>study(j))])
}
function journal(){endInspect();if(xr)return xrMenu();if(mode==='map'||mode==='walk')previous=mode;
show(label((historical?'History':'Math')+' · Field journal · '+done.length+' / 5')+'<h2>'+(done.length===5?'Expedition complete':historical?'Daniel in exile':'Numbers in Daniel')+'</h2><p>'+(historical?'Select a place to investigate its evidence. Each completed stop adds a finding here.':done.length===5?'You explored counting, subtraction and multiplication through the story.':'Visit any stop. Your discoveries are saved on this device when storage is available.')+'</p>'+stops.map((s,i)=>button((done.includes(i)?'✓  ':'')+s[0])+(historical&&done.includes(i)?'<small>'+past[i].finding+'</small>':'')).join('')+'<hr>'+button(historical?'Switch to Math':'Switch to History')+button('Explore six learning depths')+button('Historical notes & controls')+button('Reset discoveries'),[...stops.map((s,i)=>()=>go(i)),()=>{switchRoute(!historical);journal()},()=>study(),guide,()=>{if(confirm('Clear these five discoveries on this device?')){done=[];world.setFlow(0);progress();journal()}}])}
function guide(){if(mode==='map'||mode==='walk')previous=mode;
show(label('Codex Hive Labs')+'<h2>Inside Babylon</h2><p>Drag to orbit the district. Pinch or scroll to zoom. Select a marker or use Journal to visit a stop.</p><p>In Walk, drag to look and use the stick or WASD to move. Follow the paved courtyard. Select the folded map to return. Press Escape to back out.</p><details open><summary>Evidence and interpretation</summary><small>The world of Daniel, set in sixth-century BCE Babylonia, in present-day Iraq. The gate is inspired by glazed brick remains. The court, furnace, feast, den and prayer chamber are narrative exhibits arranged for learning. The furnace story is set at Dura in Daniel 3. The prayer chamber combines details from chapters 6 and 9. Scene locations and distances are illustrative. Biblical narratives and museum evidence are identified separately.</small>'+sources.map((_,i)=>link(i)).join('<br>')+'</details><small>VR requires a WebXR headset browser and tracked controllers. Aim and press the trigger to select. Use the journal to jump between stops.</small>'+button('Return to district'),[reset])}
$('help').onclick=guide;$('home').onclick=reset;$('close').onclick=hide;$('book').onclick=journal;$('begin').onclick=()=>go(stops.findIndex((s,i)=>!done.includes(i))<0?0:stops.findIndex((s,i)=>!done.includes(i)));$('walk').onclick=enterWalk;
function zoom(d){if(item){range=clamp(range*d,3.7,18);return}if(mode==='map'){dist=clamp(dist*d,16,66);dest=aerial()}}
$('plus').onclick=()=>zoom(.83);$('minus').onclick=()=>zoom(1.2);
let lightMode=0;
$('time').title='Daylight, dusk and night';$('time').setAttribute('aria-label','Change lighting');
$('time').onclick=()=>{lightMode=(lightMode+1)%3;let v=lightMode;sky.material.uniforms.warm.value=v;sun.position.set(-32,v===0?48:v===1?13:35,v===1?-20:20);sun.intensity=[3.2,2.2,.35][v];ambient.intensity=[1.15,.65,.36][v];ambient.color.set(['#dbe7f0','#c2b7d0','#879ebf'][v]);sun.color.set(['#fff0d9','#ffab65','#a9c6ff'][v]);S.fog.color.set(['#bec6cb','#b68c75','#18253d'][v]);S.environmentIntensity=[.45,.32,.12][v];R.toneMappingExposure=[1.12,1.05,.95][v];R.shadowMap.needsUpdate=true;$('time').setAttribute('aria-pressed',v>0);say(['Daylight','Dusk','Night'][v])};
let audio;
$('audio').onclick=async()=>{if(!audio){audio=new AudioContext();let buf=audio.createBuffer(1,audio.sampleRate*5,audio.sampleRate),a=buf.getChannelData(0),x=0;for(let i=0;i<a.length;i++){x=x*.978+.022*(Math.random()*2-1);a[i]=x*(.3+.18*Math.sin(i/buf.length*PI*6))}let src=audio.createBufferSource();src.buffer=buf;src.loop=true;src.connect(audio.destination);src.start();await audio.resume()}else if(audio.state==='running')await audio.suspend();else await audio.resume();
let on=audio.state==='running';$('audio').setAttribute('aria-pressed',on);$('audio').innerHTML=icon(on?'sound':'mute')};
let pointers=new Map(),gap=()=>{let [a,b]=[...pointers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])};
canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;let [x,y]=pointers.get(e.pointerId),dx=e.clientX-x,dy=e.clientY-y,old=pointers.size===2?gap():0;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(old)return zoom(old/Math.max(gap(),2));if(item){turn-=dx*.008;elev=clamp(elev+dy*.008,-1.5,1.5);return}if(mode==='map'){yaw-=dx*.005;pitch=clamp(pitch+dy*.004,.12,1.25);dest=aerial()}else if(mode==='walk'){theta-=dx*.005;tilt=clamp(tilt-dy*.005,-1.45,1.45)}else{dest=null;let a=new T.Euler().setFromQuaternion(C.quaternion,'YXZ');C.rotation.set(clamp(a.x-dy*.004,-1.48,1.48),a.y-dx*.004,0,'YXZ');currentAim.copy(C.position).addScaledVector(C.getWorldDirection(V()),5)}};
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))};
const stick=$('stick');stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)};
stick.onpointermove=e=>{if(!stick.hasPointerCapture(e.pointerId))return;let b=stick.getBoundingClientRect();stickX=clamp((e.clientX-b.x-54)/36,-1,1);stickY=clamp((e.clientY-b.y-54)/36,-1,1);stick.firstChild.style.transform='translate('+stickX*36+'px,'+stickY*36+'px)'};
stick.onlostpointercapture=()=>{stickX=stickY=0;stick.firstChild.style.transform='none'};
onkeydown=e=>{keys[e.code]=true;if(e.key==='Escape')$('panel').hidden?reset():hide()};
onkeyup=e=>keys[e.code]=false;onblur=()=>keys={};
function valid(x,z){
if(x< -31||x>31||z< -36||z>27)return false;
return !world.walls.some(([a,b,c,d])=>x>a-.22&&x<b+.22&&z>c-.22&&z<d+.22)}
function move(p,a,dx,dz,dt){let scale=dt*4/Math.max(1,Math.hypot(dx,dz));let x=p.x+(Math.cos(a)*dx+Math.sin(a)*dz)*scale,z=p.z+(Math.cos(a)*dz-Math.sin(a)*dx)*scale;if(valid(x,p.z))p.x=x;if(valid(p.x,z))p.z=z}
function walk(dt){let k=c=>keys[c]?1:0;theta+=(k('ArrowLeft')-k('ArrowRight'))*dt*1.6;tilt=clamp(tilt+(k('ArrowUp')-k('ArrowDown'))*dt,-1.4,1.4);move(pos,theta,stickX+k('KeyD')-k('KeyA'),stickY+k('KeyS')-k('KeyW'),dt);
C.position.copy(pos);C.rotation.set(tilt,theta,0,'YXZ');currentAim.copy(pos).addScaledVector(C.getWorldDirection(V()),4)}
function labels(){if(!$('panel').hidden)return;let occupied=[],nearest=-1,min=6,taken=['intro','places','subjects'].map(id=>$(id)?.getBoundingClientRect()).filter(r=>r?.width);
stops.forEach(([s,k,p],i)=>{let v=V(...p).project(C),x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2-27,b=pins[i],w=b.offsetWidth||131;
let visible=v.z<1&&v.z>-1&&x>w/2+3&&x<innerWidth-w/2-3&&y>=(innerWidth<=760?104:119)&&y<innerHeight-10;
if(mode==='walk'){let d=Math.hypot(pos.x-p[0],pos.z-p[2]);if(d<min){min=d;nearest=i}if(d>14)visible=false}else if(y>innerHeight-(mobile()?226:210)&&x<(mobile()?innerWidth:440))visible=false;
if(taken.some(r=>x+w/2>r.left-6&&x-w/2<r.right+6&&y+34>r.top&&y-44<r.bottom))visible=false;
if(occupied.some(([a,b,c])=>Math.abs(x-a)<(c+w)/2+5&&Math.abs(y-b)<49))visible=false;
b.style.visibility=visible?'visible':'hidden';if(visible){occupied.push([x,y,w]);b.style.left=x+'px';b.style.top=y+'px'}});
if(nearest>=0){$('near').innerText='Explore '+stops[nearest][0];$('near').onclick=()=>go(nearest);$('near').style.display='block'}else $('near').style.display='none'}
// Headset interface shares the same stops, questions and completion record.
const surface=doc.createElement('canvas');surface.width=1024;surface.height=1024;
const tex=new T.CanvasTexture(surface);tex.colorSpace=T.SRGBColorSpace;
const panelMesh=new T.Mesh(new T.PlaneGeometry(1.28,1.28),new T.MeshBasicMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));panelMesh.renderOrder=400;panelMesh.visible=false;rig.add(panelMesh);
let xrObject=null,xrWalk=false,snapReady=true,hit=[],controllers=[],ray=new T.Raycaster();
function board(title,desc,choices,actions){
const g=surface.getContext('2d');g.fillStyle='#0c1c2eef';g.fillRect(0,0,1024,1024);g.fillStyle='#ffda89';g.font='bold 48px Georgia';g.fillText(title,45,75);g.fillStyle='#fff';g.font='33px sans-serif';
let line='',y=139;for(let word of desc.split(' ')){if(g.measureText(line+word).width>915){g.fillText(line,45,y);y+=40;line=''}line+=word+' '}g.fillText(line,45,y);hit=[];
let start=Math.max(330,y+55),step=Math.min(80,(990-start)/choices.length);choices.forEach((choice,i)=>{let y=start+i*step;g.fillStyle='#265072';g.fillRect(40,y,944,step-6);g.fillStyle='#ffedc1';g.fillText(choice,72,y+48);hit.push([y,actions[i],step-6])});
tex.needsUpdate=true;panelMesh.visible=true;
let p=C.position.clone();let d=V(0,0,-1).applyQuaternion(C.quaternion);d.y=0;d.normalize();panelMesh.position.copy(p).addScaledVector(d,1.78).addScaledVector(d.clone().cross(V(0,1,0)),.69);panelMesh.position.y-=.08;panelMesh.rotation.y=Math.atan2(-d.x,-d.z)-.3;
}
function teleport(i){let [x,y,z]=stops[i][3],a=stops[i][4];rig.rotation.y=Math.atan2(x-a[0],z-a[2]);rig.position.set(x,0,z);rig.updateMatrixWorld(true);C.updateMatrixWorld(true)}
function xrRemove(){
 if(xrObject){rig.remove(xrObject);xrObject.traverse(o=>{if(o.isInstancedMesh)o.dispose()});xrObject=null}
}
function xrInspect(){
 xrRemove();xrObject=world.exhibit(n);rig.add(xrObject);xrObject.scale.multiplyScalar(.23);xrObject.position.copy(C.position).add(V(-.62,0,-1.42));
 let originals=new Map();xrObject.traverse(o=>{if(o.isMesh)originals.set(o,o.material)});let wire=false;
 board(names[n],lesson()[9],['Turn left','Turn right','Hologram / solid','Back to question','Field journal'],[()=>xrObject.rotation.y-=.55,()=>xrObject.rotation.y+=.55,()=>{wire=!wire;originals.forEach((m,o)=>o.material=wire?holo:m)},()=>{xrRemove();renderStop()},xrMenu])
}
function xrTravel(dt){
 let session=R.xr.getSession();if(!session)return;
 for(let input of session.inputSources){
 let axes=input.gamepad?.axes;if(!axes||axes.length<4)continue;
 if(input.handedness==='left'&&Math.hypot(axes[2],axes[3])>.15)move(rig.position,rig.rotation.y,axes[2],axes[3],dt*.48);
 if(input.handedness==='right'){if(Math.abs(axes[2])<.3)snapReady=true;else if(snapReady&&Math.abs(axes[2])>.75){rig.rotation.y-=Math.sign(axes[2])*PI/6;snapReady=false}}
 }
}
function xrMenu(){xrRemove();xrWalk=false;board((historical?'History':'Math')+'  /  '+done.length+' of 5','Trigger to choose. In Walk, use the left stick to move and right to turn. Press the trigger to reopen this journal.',[...stops.map((s,i)=>(done.includes(i)?'✓  ':'')+s[0]),'Walk freely',historical?'Switch to Math':'Switch to History','Exit VR'],[...stops.map((s,i)=>()=>go(i)),()=>{xrWalk=true;panelMesh.visible=false;rig.position.set(0,0,10);rig.rotation.y=-.84},()=>switchRoute(!historical),()=>R.xr.getSession().end()])}
for(let i=0;i<2;i++){let c=R.xr.getController(i);rig.add(c);let line=new T.Line(new T.BufferGeometry().setFromPoints([V(),V(0,0,-1)]),new T.LineBasicMaterial({color:0xffce70,depthTest:false,transparent:true}));line.renderOrder=401;line.scale.z=3;c.add(line);controllers.push(c);
c.addEventListener('selectstart',()=>{if(!xr)return;if(xrWalk)return xrMenu();ray.setFromXRController(c);let h=ray.intersectObject(panelMesh)[0];if(!h)return xrMenu();let y=(1-h.uv.y)*1024;hit.find(([v,fn,h])=>y>=v&&y<v+h)?.[1]()})}
$('vr').onclick=async()=>{try{if(!navigator.xr||!await navigator.xr.isSessionSupported('immersive-vr'))throw Error();endInspect();C.clearViewOffset();let session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']});session.addEventListener('end',()=>{xrRemove();xrWalk=xr=false;panelMesh.visible=false;rig.position.set(0,0,0);rig.rotation.y=0;reset();resize()});await R.xr.setSession(session);xr=true;$('panel').hidden=true;rig.position.set(0,0,10);mode='xr';dest=null;setTimeout(()=>{if(xr)xrMenu()},450)}catch{say('Open this site in a WebXR headset browser to enter VR. You can explore all five stops here.')}}
reset();C.position.copy(dest[0]);currentAim.copy(dest[1]);C.lookAt(currentAim);let last=0,frame=0;
R.setAnimationLoop(t=>{let dt=clamp((t-last)/1000,.001,.055);last=t;
if(!xr){
if(item){drawStudy();return}
if(mode==='visit'&&mobile())C.setViewOffset(innerWidth,innerHeight,0,innerHeight*.205,innerWidth,innerHeight);else if(C.view?.enabled)C.clearViewOffset();
if(mode==='walk'&&$('panel').hidden)walk(dt);
else if(dest){let k=matchMedia('(prefers-reduced-motion:reduce)').matches?1:1-Math.exp(-dt*6);C.position.lerp(dest[0],k);currentAim.lerp(dest[1],k);C.lookAt(currentAim);if(C.position.distanceTo(dest[0])<.005&&currentAim.distanceTo(dest[1])<.005)dest=null}
C.updateMatrixWorld();if(dest||frame%6===0||mode==='walk')labels()}
if(xr&&xrWalk)xrTravel(dt);sky.position.copy(xr?rig.position:C.position);
S.fog.density=lightMode===2?.006:.0035;
if(world.tick(t*.001))R.shadowMap.needsUpdate=true;R.render(S,C);if(location.search.includes('metrics'))window.renderMetrics={calls:R.info.render.calls,triangles:R.info.render.triangles,textures:R.info.memory.textures,geometries:R.info.memory.geometries};if(frame++===0)$('loading').remove()});