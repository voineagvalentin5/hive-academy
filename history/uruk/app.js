import {historyStops as past,historyDepths,sources} from './history.js'
import * as T from './three.js'
import {district} from './world.js'
const $=s=>document.getElementById(s),doc=document,body=doc.body,PI=Math.PI,clamp=T.MathUtils.clamp,V=(...a)=>new T.Vector3(...a);
const paths={pin:'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13 M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 5q6 7 0 14',vr:'M2 7Q2 5 5 5h14q3 0 3 3v8q0 4-6 2l-3-3h-2l-3 3q-6 2-6-2zM8 11h-1m10 0h-1',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6 3V6',walk:'M14 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M5 12l3-4 5-1 3 5h4m-8-4-2 7 5 3v4m-5-7-5 7',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',river:'M2 7q3-3 7 0t7 0q3-3 6 0M2 12q3-3 7 0t7 0q3-3 6 0M2 17q3-3 7 0t7 0q3-3 6 0',grain:'M12 22V8m0 1Q7 5 12 2q5 3 0 7M12 14Q5 14 5 8q7 1 7 6Q19 14 19 8q-7 1-7 6 M12 20Q5 20 5 14q7 1 7 6Q19 20 19 14q-7 1-7 6',house:'M2 11l10-8 10 8m-17-2v12h5v-7h4v7h5V9',tablet:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M7 8h10M7 12h10M7 16h6',temple:'M2 21v-4h3v-4h3V6h8v7h3v4h3v4zM6 6h12M12 13V9M5 17h14M8 13h8',check:'M4 12l5 5L20 6'};
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[n]+'"/></svg>';
doc.querySelectorAll('i').forEach(e=>e.innerHTML=icon(e.dataset.i))
const canvas=doc.createElement('canvas'),ctx=canvas.getContext('webgl2',{antialias:true,alpha:false,xrCompatible:false});
if(!ctx){$('loading').innerText='This district needs WebGL 2. Enable graphics acceleration and reopen it in a current browser.';throw Error('WebGL 2 unavailable')}
const R=new T.WebGLRenderer({canvas,context:ctx,antialias:true}),S=new T.Scene(),C=new T.PerspectiveCamera(46,1,.045,220),rig=new T.Group();
$('scene').append(canvas);S.add(rig);rig.add(C);R.xr.enabled=true;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;
let sun=new T.DirectionalLight('#ffdeb1',2.65),ambient=new T.HemisphereLight('#fffcf1','#e4ac83',1.65);
sun.position.set(-42,39,17);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-41,right:41,top:40,bottom:-40,near:1,far:139});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00026;sun.shadow.normalBias=.025;
S.add(sun,ambient);S.fog=new T.FogExp2('#ffe3c0',.0106);
let sky=new T.Mesh(new T.SphereGeometry(174,32,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{warm:{value:0}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d; uniform float warm;
void main(){vec3 n=normalize(d);float h=clamp(n.y*2.1,0.,1.);vec3 c=mix(mix(vec3(1.,.84,.67),vec3(1.,.59,.31),warm),mix(vec3(.21,.57,.8),vec3(.12,.18,.38),warm),pow(h,.62));float a=distance(n,normalize(vec3(-.68,.095,-1.)));c+=vec3(1.,.8,.43)*(.45*exp(-a*5.)+1.-smoothstep(.031,.034,a));gl_FragColor=vec4(c,1.);}`}));
S.add(sky);let world=district(S);
const stops=[
['River landing','river',[-15.65,1.5,9],[-10,3.4,15.7],[-15.5,0,11], 'Water made heavy cargo easier to move. Imagine three boats arriving with four baskets of grain each. How many baskets must the landing crew account for?', ['7 baskets','12 baskets','16 baskets'],1,'Three groups of four make twelve. The boats and quantities are illustrative.','The river supported settlement. The dock layout and boat shapes are reconstructed.'],
['Barley fields','grain',[-5,1,2],[-9.3,4.8,11],[-6.8,.4,6],'Try the gate. A shared canal has three units of water. Send two to these fields and leave one for the next farm.', ['Close gate','Divert 2 units','Divert all 3'],1,'The fields receive two units. One remains downstream. Watch the canal rise and the crop respond.','This is a water budget. Crop height represents a season in seconds. The wooden gate is an illustration, not an excavated device.'],
['Courtyard house','house',[10,3.8,1],[6,2.1,7],[10,1.4,2],'Of the twelve baskets delivered, a household receives five. Keep the rest for the storeroom. How many should the scribe record for storage?', ['5 baskets','17 baskets','7 baskets'],2,'Twelve delivered minus five distributed leaves seven in storage.','Mudbrick is documented at Uruk. The house plan, jars and household allocation are illustrative.'],
['Scribe’s table','tablet',[10,2.9,11],[10.33,1.46,12.06],[10.28,.88,11],'Record seven baskets. Press marks into the practice clay, then check your record. Here a large mark counts five and a small one counts one.',[],0,'One group of five and two singles, or seven singles, record seven. A written total can be checked later.','An actual early tablet at The Met probably records grain distribution. Our practice marks are a counting exercise, not a transcription.'],
['White Temple','temple',[4,13,-21],[-4,10.9,-13.9],[4,11.4,-19],'From the raised sanctuary, consider the evidence. Which claim can a tablet recording grain distribution support?', ['All families got equal shares','Someone kept track of grain','The temple owned every boat'],1,'Records support an accounting system. They cannot tell us how every household lived or who owned every boat.','The raised White Temple inspires this model. Its proportions, stair route, finish and view across this district are interpretive.']
];
let done=[],level=0,marks=[],n=-1,mode='map',yaw=.34,dist=47,pitch=.345,look=V(0,5.9,1),theta=0,tilt=0,pos=V(-11,1.65,12),dest=null,keys={},stickX=0,stickY=0,panels=[],xr=false,answer='',good=false,previous='map',notice;
let historical=true;
const key=()=>historical?'uruk-history-1':'uruk-1';
function loadRecord(){done=[];try{let a=JSON.parse(localStorage.getItem(key())||'[]');if(Array.isArray(a))done=[...new Set(a.filter(x=>Number.isInteger(x)&&x>=0&&x<5))]}catch{}}
loadRecord();
const lesson=()=>historical?[...stops[n].slice(0,5),past[n].question,past[n].choices,past[n].right,past[n].why,past[n].evidence]:stops[n];
const link=k=>'<a href="'+sources[k][1]+'" target="_blank" rel="noopener">'+sources[k][0]+'</a>';
function switchRoute(value){
 if(value===historical)return;
 historical=value;loadRecord();progress();
 $('hist').setAttribute('aria-pressed',historical);$('math').setAttribute('aria-pressed',!historical);
 doc.querySelector('#intro p').textContent=historical?'What made Uruk a city? Look for clues in boats, buildings and clay tablets.':'Follow twelve baskets of grain from a boat to a scribe’s account.';
 if(xr){xrMenu();return}
 if(mode==='visit'&&n>=0)go(n);else if(!$('panel').hidden)journal();
}
$('hist').onclick=()=>switchRoute(true);$('math').onclick=()=>switchRoute(false);
const pins=stops.map(([s,k],i)=>{let b=doc.createElement('button');b.className='pin';b.title=s;b.setAttribute('aria-label',s);b.onclick=()=>go(i);$('markers').appendChild(b);return b});
function progress(){$('count').textContent=done.length+'/5';pins.forEach((b,i)=>b.innerHTML='<i>'+icon(done.includes(i)?'check':stops[i][1])+'</i><span>'+stops[i][0]+'</span>');try{localStorage.setItem(key(),JSON.stringify(done));localStorage.setItem('hive-academy-continue-v1',JSON.stringify({u:historical?'/history/uruk/':'/history/uruk/?subject=math',t:'Uruk',s:historical?'History':'Math in history',i:1,n:6}))}catch{}}
progress();
let mobile=()=>innerWidth<=760&&innerHeight>540;
function resize(){C.aspect=innerWidth/innerHeight;C.fov=mobile()?56:46;C.updateProjectionMatrix();R.setPixelRatio(Math.min(devicePixelRatio,mobile()?1.5:1.35));R.setSize(innerWidth,innerHeight);if(mode==='visit')frameStop();else if(mode==='map')dest=aerial()}
addEventListener('resize',resize);resize();
function say(msg){clearTimeout(notice);$('toast').innerText=msg;notice=setTimeout(()=>$('toast').innerText='',3600)}
function aerial(){
let d=dist*(mobile()?1.61:Math.max(1,1.24/C.aspect)),p=mobile()?pitch+.11:pitch;
let center=look.clone();if(mobile()){center.z+=10;center.y=2};
return [center.clone().add(V(Math.sin(yaw)*Math.cos(p),Math.sin(p),Math.cos(yaw)*Math.cos(p)).multiplyScalar(d)),center]}
function frameStop(){let s=stops[n],eye=V(...s[3]),aim=V(...s[4]);if(!xr){
let f=aim.clone().sub(eye),right=f.clone().cross(V(0,1,0)).normalize();
if(mobile()){
 eye.addScaledVector(f,-.25);if(n===3)eye.set(10.32,1.81,12.28)
}else aim.addScaledVector(right,f.length()*.18)
dest=[eye,aim]}else teleport(n)}
let currentAim=look.clone();
function reset(){endInspect();mode='map';n=-1;yaw=.34;dist=47;pitch=.345;body.className='';$('panel').hidden=true;$('near').style.display='none';dest=aerial()}
function enterWalk(){mode='walk';n=-1;body.className='walking';$('panel').hidden=true;dest=null;pos.set(-10,1.68,11);theta=-.84;tilt=-.08;if(!xr)say('Drag to look · Move with the stick or WASD · Select a place to investigate')}
function hide(){if(item){endInspect();frameStop();renderStop();return}if(xr){xrMenu();return}if(previous==='walk'){mode='walk';n=-1;body.className='walking';dest=null;$('panel').hidden=true}else reset()}
function show(html,actions){
 body.className='busy';$('near').style.display='none';$('panel').hidden=xr;$('lesson').innerHTML=html;
 $('lesson').querySelectorAll('button').forEach((b,i)=>b.onclick=actions[i]);
 $('panel').scrollTop=0;
}
const button=(s,primary=false)=>'<button '+(primary?'class="primary"':'')+'>'+s+'</button>',label=s=>'<div class="eyebrow">'+s+'</div>';
let xrRead=false;function go(i){xrRead=false;endInspect();if(mode==='map'||mode==='walk')previous=mode;mode='visit';n=i;answer='';good=false;marks=[];frameStop();renderStop()}
function respond(i){
let s=lesson();if(!historical&&n===1)world.setFlow([0,2,3][i]);
good=!historical&&n===3?marks.reduce((a,b)=>a+b,0)===7:i===s[7];
answer=good?s[8]:historical?past[n].hint:n===1?(i===0?'No water reaches these fields. Try opening the gate.':'All three units went to these fields. Nothing is left downstream.'):n===3?'Count again. The storeroom needs exactly seven.':n===0?'Count four baskets once for each of the three boats.':n===2?'Start with twelve and take away five.':'Which claim needs the fewest assumptions?';
if(good&&!done.includes(n)){done.push(n);progress()}renderStop()}
function next(){if(n<4)go(n+1);else journal()}
function renderStop(){
 if(n===3)world.impress(historical?[5,1,1]:marks);
let s=lesson(),buttons=s[6].slice(),actions=buttons.map((_,i)=>()=>respond(i));
if(!historical&&n===3){buttons=['Press 5','Press 1','Clear clay','Check record'];actions=[()=>mark(5),()=>mark(1),()=>{marks=[];answer='';good=false;renderStop()},()=>respond(0)]}
let clay=marks.map(m=>m===5?'●':'▸').join(' ')||'Unmarked clay';
if(xr&&historical&&!good&&!answer&&!xrRead){return board(past[n].title,past[n].story,['Examine evidence','Inspect object','Journal'],[()=>{xrRead=true;renderStop()},xrInspect,xrMenu])}
if(xr){let b=good?['Continue']:buttons;return board(s[0],(answer||s[5])+(!historical&&n===3?'   '+clay:''),[...b,'Inspect object','Field journal'],[...(good?[next]:actions),xrInspect,xrMenu])}
let html=label((historical?'History':'Math')+' · '+(n+1)+' of 5 · '+s[0])+'<h2>'+(historical?past[n].title:s[0])+'</h2>';
if(historical&&!good)html+='<p>'+past[n].story+'</p>';
if(historical&&n===1&&!good){html+=button('Raise the gate')+button('Lower the gate');actions.unshift(()=>world.setFlow(2),()=>world.setFlow(0))}
if(!good)html+='<p><strong>'+s[5]+'</strong></p>';
if(!historical&&n===3)html+='<div style="background:#daa471;color:#622f14;padding:12px;border-radius:10px;text-align:center;font-size:19px">'+clay+'</div>';
if(answer)html+='<p role="status"><strong>'+answer+'</strong></p>';
if(good){html+=button(n===4?'Review journal':'Continue to '+stops[n+1][0],true);actions=[next];if(!historical&&n===1){html+=button('Experiment again');actions.push(()=>{good=false;answer='';renderStop()})}}
else html+=buttons.map(b=>button(b)).join('');
html+=button('Inspect '+names[n].toLowerCase());actions.push(inspect);html+='<details><summary>Evidence & reconstruction</summary><small>'+s[9]+'</small>'+(historical?link(past[n].source)+(n===3?'<br>'+link(1):''):'')+'</details>';
show(html,actions);
}
const names=['Cargo boat','Canal gate','Storage jars','Practice tablet','Temple terrace'];
const stories=[
'Before railways and roads, waterways connected settlements. Imagine moving a harvest by land. What changes if a boat carries the load instead?',
'Water arriving at a channel can take more than one path. Raising the barrier lets more enter one branch and leaves less for the other.',
'A jar can outlast its contents by thousands of years. A vessel’s shape alone cannot tell you which food was inside. Archaeologists can also study traces left on the surface.',
'Early accounts preserved information after goods changed hands. Compare the marks you made with the linked museum tablet. Look for clusters of marks before trying to read them.',
'Mudbrick construction brought a building high above the plain. Follow the stairs with your eyes and compare the work needed for the platform with the work needed for the sanctuary.'
];
let item=null,turn=.64,elev=.37,range=6;
const studio=new T.Scene(),viewer=new T.PerspectiveCamera(43,1,.05,50),keyLight=new T.DirectionalLight(0xffe1c0,3),holo=new T.MeshBasicMaterial({color:0x69deff,wireframe:true,transparent:true,opacity:.38});
keyLight.position.set(3,6,4);studio.add(keyLight,new T.HemisphereLight(0xfff6eb,0xaabadd,1.8));studio.background=new T.Color('#091829');
function endInspect(){if(!item)return;studio.remove(item);item.traverse(o=>{if(o.isInstancedMesh)o.dispose()});item=null;studio.overrideMaterial=null}
function inspect(){
item=world.exhibit(n);studio.add(item);turn=n===0?1.1:.55;elev=n===3?1.12:.33;range=mobile()?11:6;
show(label('Object study')+'<h2>'+names[n]+'</h2><p>'+stories[n]+'</p><small>Drag to rotate. Scroll or pinch to zoom.</small>'+button('Hologram')+button('Turn left')+button('Turn right')+button('Return to investigation',true),[e=>{studio.overrideMaterial=studio.overrideMaterial?null:holo;e.currentTarget.textContent=studio.overrideMaterial?'Solid model':'Hologram'},()=>turn-=.46,()=>turn+=.46,hide])
}
function drawStudy(){
viewer.aspect=innerWidth/innerHeight;viewer.position.set(Math.sin(turn)*Math.cos(elev),Math.sin(elev),Math.cos(turn)*Math.cos(elev)).multiplyScalar(range);viewer.lookAt(0,0,0);viewer.setViewOffset(innerWidth,innerHeight,mobile()?0:innerWidth*.15,mobile()?innerHeight*.205:0,innerWidth,innerHeight);R.render(studio,viewer)
}
function mark(v){marks.push(v);if(marks.length>10)marks.shift();answer='';renderStop()}
const mathDepths=[
['Notice','Look for the river, the canal and the field. Which two places does the canal connect?','The canal carries water from the river toward the fields.'],
['Describe','Choose a boat, a jar and a tablet. What different jobs could they do?','Carry goods, hold goods and remember amounts.'],
['Explain','Why might a growing city need records?','Several people can handle the same delivery. A record lets them compare what arrived with what was distributed.'],
['Measure','Try the three gate settings. How many units remain downstream each time?','Subtract each diversion from three. The downstream amounts are three, one and zero.'],
['Calculate','Five of twelve baskets went to a household. What percentage went into storage?','Seven divided by twelve is about 58.3 percent. The quantities belong to this exercise.'],
['Evaluate','Examine the museum tablet in Historical notes. Does it prove our district looked like this?','The tablet supports an interpretation about grain accounting. Street locations would need independent evidence, such as excavated building plans.']
];
function study(i=0){
 let depths=historical?historyDepths:mathDepths;let [name,q,a]=depths[i];
 show(label('Learning depth · '+(i+1)+' / 6')+'<h2>'+name+'</h2><p>'+q+'</p><details><summary>Compare your thinking</summary><p>'+a+'</p></details>'+button(i<5?'Next depth':'Back to journal',true)+depths.map(([title],j)=>button((i===j?'✓ ':'')+title)).join(''),[()=>i<5?study(i+1):journal(),...depths.map((_,j)=>()=>study(j))])
}
function journal(){endInspect();if(xr)return xrMenu();if(mode==='map'||mode==='walk')previous=mode;
show(label((historical?'History':'Math')+' · Field journal · '+done.length+' / 5')+'<h2>'+(done.length===5?'Expedition complete':historical?'How Uruk grew':'The grain trail')+'</h2><p>'+(historical?'Select a place to investigate its evidence. Each completed stop adds a finding here.':done.length===5?'You followed twelve baskets from a boat to a written account. What can the record tell a historian?':'Visit any stop. Your discoveries are saved on this device when storage is available.')+'</p>'+stops.map((s,i)=>button((done.includes(i)?'✓  ':'')+s[0])+(historical&&done.includes(i)?'<small>'+past[i].finding+'</small>':'')).join('')+'<hr>'+button(historical?'Switch to Math':'Switch to History')+button('Explore six learning depths')+button('Historical notes & controls')+button('Reset discoveries')+'<hr><a href="/history/">All history lessons</a> · <a href="/history/great-pyramids/">Next in history · Giza</a> · <a href="/math/">Math</a>',[...stops.map((s,i)=>()=>go(i)),()=>{switchRoute(!historical);journal()},()=>study(),guide,()=>{if(confirm('Clear these five discoveries on this device?')){done=[];world.setFlow(0);progress();journal()}}])}
function guide(){if(mode==='map'||mode==='walk')previous=mode;
show(label('Codex Hive Labs')+'<h2>Inside Uruk</h2><p>Drag to orbit the district. Pinch or scroll to zoom. Select a marker or use Journal to visit a stop.</p><p>In Walk, drag to look and use the stick or WASD to move. Use the bridges. Select the folded map to return. Press Escape to back out.</p><details open><summary>Evidence and interpretation</summary><small>Late fourth millennium BCE, southern Iraq. This teaching district combines places at a compressed scale. The raised sanctuary, houses and canal are artistic reconstructions. Streets, planting, gate mechanics and all quantities are illustrative.</small><a href="https://www.metmuseum.org/essays/uruk-the-first-city" target="_blank" rel="noopener">The Met · Uruk, the first city</a><br><a href="https://www.metmuseum.org/art/collection/search/327385" target="_blank" rel="noopener">The Met · Grain account, c. 3100–2900 BCE</a><br><a href="https://smarthistory.org/white-temple-and-ziggurat-uruk/" target="_blank" rel="noopener">Smarthistory · White Temple</a></details><small>VR requires a WebXR headset browser and tracked controllers. Aim and press the trigger to select. Use the journal to jump between stops.</small>'+button('Return to district'),[reset])}
$('help').onclick=guide;$('home').onclick=reset;$('close').onclick=hide;$('book').onclick=journal;$('begin').onclick=()=>go(stops.findIndex((s,i)=>!done.includes(i))<0?0:stops.findIndex((s,i)=>!done.includes(i)));$('walk').onclick=enterWalk;
function zoom(d){if(item){range=clamp(range*d,3.7,18);return}if(mode==='map'){dist=clamp(dist*d,16,66);dest=aerial()}}
$('plus').onclick=()=>zoom(.83);$('minus').onclick=()=>zoom(1.2);
$('time').onclick=()=>{let v=sky.material.uniforms.warm.value=1-sky.material.uniforms.warm.value;sun.position.set(-42,v?14:39,v?-22:17);ambient.intensity=v?1.05:1.65;ambient.color.set(v?'#bfc4fb':'#fffcf1');sun.color.set(v?'#ff9950':'#ffdeb1');S.fog.color.set(v?'#ffa777':'#ffe3c0');R.shadowMap.needsUpdate=true;$('time').setAttribute('aria-pressed',!!v);say(v?'Sunset':'Daylight')};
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
if(x< -12.55||x>20.7||z< -8.6||z>19.6)return false;
if(Math.abs(z-7)<.93&&x<8.2&&Math.min(Math.abs(x+5),Math.abs(x-4))>1.03)return false;
return !world.walls.some(([a,b,c,d])=>x>a-.22&&x<b+.22&&z>c-.22&&z<d+.22)}
function move(p,a,dx,dz,dt){let scale=dt*4/Math.max(1,Math.hypot(dx,dz));let x=p.x+(Math.cos(a)*dx+Math.sin(a)*dz)*scale,z=p.z+(Math.cos(a)*dz-Math.sin(a)*dx)*scale;if(valid(x,p.z))p.x=x;if(valid(p.x,z))p.z=z}
function walk(dt){let k=c=>keys[c]?1:0;theta+=(k('ArrowLeft')-k('ArrowRight'))*dt*1.6;tilt=clamp(tilt+(k('ArrowUp')-k('ArrowDown'))*dt,-1.4,1.4);move(pos,theta,stickX+k('KeyD')-k('KeyA'),stickY+k('KeyS')-k('KeyW'),dt);
C.position.copy(pos);C.rotation.set(tilt,theta,0,'YXZ');currentAim.copy(pos).addScaledVector(C.getWorldDirection(V()),4)}
function labels(){if(!$('panel').hidden)return;let occupied=[],nearest=-1,min=6,taken=['intro','places','subjects'].map(id=>$(id)?.getBoundingClientRect()).filter(r=>r?.width);
stops.forEach(([s,k,p],i)=>{let v=V(...p).project(C),x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2-27,b=pins[i],w=innerWidth<=760||innerHeight<=540?46:b.offsetWidth||131;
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
const g=surface.getContext('2d');g.fillStyle='#0c1c2eef';g.fillRect(0,0,1024,1024);g.fillStyle='#ffda89';g.font='bold 48px Montserrat, Georgia';g.fillText(title,45,75);g.fillStyle='#fff';g.font='33px sans-serif';
let line='',y=139;for(let word of desc.split(' ')){if(g.measureText(line+word).width>915){g.fillText(line,45,y);y+=40;line=''}line+=word+' '}g.fillText(line,45,y);hit=[];
choices.forEach((choice,i)=>{let y=330+i*86;g.fillStyle='#265072';g.fillRect(40,y,944,80);g.fillStyle='#ffedc1';g.fillText(choice,72,y+52);hit.push([y,actions[i]])});
tex.needsUpdate=true;panelMesh.visible=true;
let p=C.position.clone();let d=V(0,0,-1).applyQuaternion(C.quaternion);d.y=0;d.normalize();panelMesh.position.copy(p).addScaledVector(d,1.78).addScaledVector(d.clone().cross(V(0,1,0)),.69);panelMesh.position.y-=.08;panelMesh.rotation.y=Math.atan2(-d.x,-d.z)-.3;
}
function teleport(i){let [x,y,z]=stops[i][3],a=stops[i][4];rig.rotation.y=Math.atan2(x-a[0],z-a[2]);rig.position.set(x,i===4?9.36:0,z);rig.updateMatrixWorld(true);C.updateMatrixWorld(true)}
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
function xrMenu(){xrRemove();xrWalk=false;board((historical?'History':'Math')+'  /  '+done.length+' of 5','Trigger to choose. In Walk, use the left stick to move and right to turn. Press the trigger to reopen this journal.',[...stops.map((s,i)=>(done.includes(i)?'✓  ':'')+s[0]),'Walk freely',historical?'Switch to Math':'Switch to History','Exit VR'],[...stops.map((s,i)=>()=>go(i)),()=>{xrWalk=true;panelMesh.visible=false;rig.position.set(-10,0,11);rig.rotation.y=-.84},()=>switchRoute(!historical),()=>R.xr.getSession().end()])}
for(let i=0;i<2;i++){let c=R.xr.getController(i);rig.add(c);let line=new T.Line(new T.BufferGeometry().setFromPoints([V(),V(0,0,-1)]),new T.LineBasicMaterial({color:0xffce70,depthTest:false,transparent:true}));line.renderOrder=401;line.scale.z=3;c.add(line);controllers.push(c);
c.addEventListener('selectstart',()=>{if(!xr)return;if(xrWalk)return xrMenu();ray.setFromXRController(c);let h=ray.intersectObject(panelMesh)[0];if(!h)return xrMenu();let y=(1-h.uv.y)*1024;hit.find(([v])=>y>=v&&y<v+80)?.[1]()})}
$('vr').onclick=async()=>{try{if(!navigator.xr||!await navigator.xr.isSessionSupported('immersive-vr'))throw Error();endInspect();C.clearViewOffset();let session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']});session.addEventListener('end',()=>{xrRemove();xrWalk=xr=false;panelMesh.visible=false;rig.position.set(0,0,0);rig.rotation.y=0;reset();resize()});await R.xr.setSession(session);xr=true;$('panel').hidden=true;rig.position.set(-10,0,11);mode='xr';dest=null;setTimeout(()=>{if(xr)xrMenu()},450)}catch{say('Open this site in a WebXR headset browser to enter VR. You can explore all five stops here.')}}
reset();C.position.copy(dest[0]);currentAim.copy(dest[1]);C.lookAt(currentAim);let last=0,frame=0;
R.setAnimationLoop(t=>{let dt=clamp((t-last)/1000,.001,.055);last=t;
if(!xr){
if(item){drawStudy();return}
if(mode==='visit'&&mobile())C.setViewOffset(innerWidth,innerHeight,0,innerHeight*.205,innerWidth,innerHeight);else if(C.view?.enabled)C.clearViewOffset();
if(mode==='walk'&&$('panel').hidden)walk(dt);
else if(dest){let k=matchMedia('(prefers-reduced-motion:reduce)').matches?1:1-Math.exp(-dt*6);C.position.lerp(dest[0],k);currentAim.lerp(dest[1],k);C.lookAt(currentAim);if(C.position.distanceTo(dest[0])<.005&&currentAim.distanceTo(dest[1])<.005)dest=null}
C.updateMatrixWorld();if(dest||frame%6===0||mode==='walk')labels()}
if(xr&&xrWalk)xrTravel(dt);sky.position.copy(xr?rig.position:C.position);
S.fog.density=mobile()&&mode==='map'?.0079:.0106;
world.tick(t*.001);R.render(S,C);if(frame++===0)$('loading').remove()});

if(new URLSearchParams(location.search).get('subject')==='math')switchRoute(false);
