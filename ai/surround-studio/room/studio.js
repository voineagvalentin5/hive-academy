import {compose,graph,names,wav} from './audio.js'
const $=id=>document.getElementById(id),click=(id,fn)=>$(id).onclick=fn,status=s=>$('status').textContent=s,clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const canvas=$('field'),c=canvas.getContext('2d'),colors=['#96f7ff','#ffd38a','#96caff','#80ffe9','#ffdb9e','#d4baff','#aaffcf','#ffab93','#89ddff','#f5c5e7','#a3ffc5','#ffe59a']
let ac,tracks=[],selected=0,live,start=0,pos=0,length=0,visible=true,busy=false,kind='Loop',width,height,points=[]
let bpm=96,root=0,minor=true,steps=['1000001010000010','1010101010101010','1000100010001000','0010010000100100','1000000010000000'].map(s=>[...s].map(Number))
if(['#lab','#history','#library'].includes(location.hash))$('back').href='https://codex-hive.com/study/'+location.hash
function audio(){ac??=new AudioContext({sampleRate:44100});if(ac.state==='suspended')ac.resume();return ac}
function popup(title,html){$('title').textContent=title;$('body').innerHTML=html;$('modal').showModal()}
let room,opened=false,seated=false
function orient(yaw,pitch){
 const c=Math.cos(pitch),s=Math.sin(pitch),x=Math.sin(yaw),z=Math.cos(yaw)
 ac?.listener.setOrientation(-x*c,s,-z*c,x*s,c,z*s)
}
function seat(on){
 seated=on;room?.seat(on)
 document.body.classList.toggle('seated',on)
 $('seat').textContent=on?'Overview':'Listen 360°'
 $('seat').setAttribute('aria-pressed',on)
 if(on){
  setView(true);expand(true)
  status('Drag the room to turn · Tap open space to face forward · Headphones recommended')
 }else status('Drag to look around · Tap a gold point')
}
click('seat',()=>seat(!seated))
function expand(v){opened=v;$('dock').hidden=!v;document.body.classList.toggle('expanded',v);$('tools').textContent=v?'Hide tools':'Tools'}
click('tools',()=>expand(!opened))
click('labels',()=>$('labels').setAttribute('aria-pressed',document.body.classList.toggle('labels')))
click('focus',()=>{setView(false);$('focus').textContent=room.focus()?'Step back':'Approach desk'})
function position(){return live?Math.max(0,ac.currentTime-start):pos}
function pause(){if(live){pos=position()%length;live.stop();live=null}$('play').textContent='Play'}
function play(){
 audio()
 $('transport').hidden=false
 if(!tracks.length)build()
 const t=audio().currentTime+.05;start=t-pos;live=graph(ac,tracks,pos,t);$('play').textContent='Pause'
}
function toggle(){live?pause():play()}
click('play',toggle)
function load(bufs,labels,type){
 pause();pos=0;kind=type;length=Math.max(...bufs.map(b=>b.duration))
 tracks=bufs.map((buf,i)=>({buf,label:labels[i],x:bufs.length>5?(i%4-1.5)*.49:bufs.length===1?0:(i/(bufs.length-1)-.5)*1.48,y:bufs.length>5?.26+Math.floor(i/4)*.17:[.48,.32,.51,.35,.49][i],z:.5,vol:1,loop:type==='Loop'}))
 $('channels').replaceChildren(...tracks.map((t,i)=>{const b=document.createElement('button');b.title=t.label;b.textContent=(i+1)+' · '+t.label.slice(-16);b.style.color=colors[i];b.onclick=()=>select(i);return b}))
 $('strip').hidden=true;$('transport').hidden=false;setView(!room||type!=="Loop");selected=0
 status(type==='Loop'?bpm+' BPM · Drag a sound to place it':type==='Split'?'Estimated layers · Some bleed is expected':'Aligned at 0:00 · Drag sounds to place them')
}
function build(){load(compose(audio(),bpm,root,minor,steps),names,'Loop')}
function select(i){selected=i;$('strip').hidden=false;const t=tracks[i];$('name').textContent=t.label;$('num').textContent='STEM '+String(i+1).padStart(2,'0');$('level').value=t.vol*100;$('pan').value=t.x*100;$('depth').value=t.z*100;sync()}
function sync(){
 const t=tracks[selected];$('db').textContent=t.vol?(20*Math.log10(t.vol)).toFixed(1)+' dB':'−∞'
 for(let k of ['solo','mute'])$(k).setAttribute('aria-pressed',!!t[k])
 live?.update()
}
for(const [id,k] of [['level','vol'],['pan','x'],['depth','z']])$(id).oninput=()=>{tracks[selected][k]=+$(id).value/100;sync()}
for(let k of ['mute','solo'])click(k,()=>{let t=tracks[selected];t[k]=!t[k];sync()})
click('hide',()=>$('strip').hidden=true)
$('seek').oninput=()=>{const was=!!live;pause();pos=length*Math.min(.999,$('seek').value/1000);if(was)play()}
function setView(v){if(!v&&seated)seat(false);visible=v;if(v){room?.overview();$('focus').textContent='Approach desk'}$('channels').hidden=!v;$('view').textContent=v?'Room only':'Show mixer';if(!v)$('strip').hidden=true}
click('view',()=>{if(!tracks.length)build();setView(!visible);expand(visible)})
click('help',()=>popup('Working in Studio','<p>Listen 360° puts you at the listening position. Drag the background to turn, tap empty space to recenter, and pinch to change your view. Use headphones to hear the direction change. This changes monitoring only. The WAV export faces forward.</p><p>Drag to look around. Pinch to zoom. Tap the sign for light, left speaker to play, right speaker for the spatial mixer, screens for stem import and motion, keyboard to compose, left pads to load and right pads to export. Drag faders vertically. Play the starter loop or use Compose to edit five instruments. Tap a sphere for its fader, solo or dry WAV. Drag to pan and change height. Behind / front moves through the listening position. Headphones work best.</p><p>Import a ZIP or up to 12 aligned audio files. Motion Studio copies the dry tracks to the movement editor. New sessions replace the current one. Save a version in Projects before leaving.</p><p>Saved versions stay in this browser. Mix WAV renders the whole session, or one loop. VR needs a WebXR headset. Use a controller trigger to grab a sound. Release to place it.</p>'))
click('make',()=>{
 let draft=steps.map(a=>a.slice())
 popup('Compose a loop','<div class=row><label>BPM <input type=number id=tempo min=40 max=240 value='+bpm+'></label><select id=key aria-label=Key>'+('C C♯ D E♭ E F F♯ G A♭ A B♭ B').split(' ').map(k=>'<option>'+k+'</option>').join('')+'</select><select id=mode aria-label=Scale><option>Major</option><option>Minor</option></select></div><p>16 steps · Keys / Drums / Bass / Lead / Air</p><div id=pattern></div><button id=apply class=primary>Replace session & play</button> <button id=clear>Clear steps</button>')
 $('key').selectedIndex=root;$('mode').selectedIndex=+minor
 function draw(){$('pattern').replaceChildren(...draft.flatMap((row,i)=>row.map((v,j)=>{let b=document.createElement('button');b.setAttribute('aria-label',names[i]+' '+(j+1));b.setAttribute('aria-pressed',!!v);b.onclick=()=>{row[j]=+!row[j];b.setAttribute('aria-pressed',!!row[j])};return b})))}
 draw();click('clear',()=>{draft.forEach(r=>r.fill(0));draw()})
 click('apply',()=>{if(!$('tempo').value||!$('tempo').reportValidity())return;steps=draft;bpm=+$('tempo').value;root=$('key').selectedIndex;minor=$('mode').selectedIndex;$('modal').close();build();play()})
})
function lock(v){busy=v;for(const id of ['make','add','motion','mix','vr','projects'])$(id).disabled=v}
async function run(fn){if(busy)return;lock(true);try{await fn()}catch(e){status(e.message||'Audio unavailable. Try WAV or MP3.')}finally{lock(false)}}
import {collect,decodeStems} from './stems.js'
click('add',()=>{
 popup('Import stems','<p>Select a Suno ZIP or separate audio files from one export. Use WAV for best alignment. MP3 and other formats depend on your browser. All tracks start at 0:00. A full mix opens as one track.</p><p>Up to 12 mono or stereo tracks, 10 minutes each. Large sessions need more memory. Save your current project before replacing it.</p><button class=primary id=choose>Choose ZIP or tracks</button><div id=review></div>')
 const panel=$('review')
 click('choose',()=>{audio();$('files').click()})
 $('files').onchange=()=>run(async()=>{
  const files=[...$('files').files];$('files').value=''
  if(!files.length)return
  panel.textContent='Reading files…'
  try{
   const rows=await collect(files)
   panel.innerHTML='<p>Leave out the master mix and duplicate formats. Uncheck any tracks you do not want.</p><section id=pack></section><p id=count role=status></p><button id=usePack class=primary>Replace session</button>'
   if(!panel.isConnected)return
   const use=$('usePack'),msg=$('count')
   const inputs=rows.map(row=>{
    const label=document.createElement('label'),input=document.createElement('input')
    input.type='checkbox';input.checked=rows.length<=12
    label.append(input,document.createTextNode(row.path))
    $('pack').append(label);return input
   })
   const chosen=()=>rows.filter((r,i)=>inputs[i].checked)
   function count(){
    const list=chosen(),mb=Math.ceil(list.reduce((s,f)=>s+f.size,0)/1e6)
    msg.textContent=list.length+' of '+rows.length+' selected · '+mb+' MB'+(list.length>12?' · Choose up to 12':'')
    use.disabled=!list.length||list.length>12
   }
   count();$('pack').onchange=count
   use.onclick=()=>run(async()=>{
    const list=chosen()
    const controls=[use,$('choose'),...inputs]
    controls.forEach(el=>el.disabled=true)
    try{
     const {buffers,labels}=await decodeStems(list,audio(),(i,n)=>{
      if(!panel.isConnected||!$('modal').open)throw Error('Canceled')
      msg.textContent='Decoding '+i+' of '+n+'…'
     })
     if(!panel.isConnected||!$('modal').open)return
     const times=buffers.map(b=>b.duration),different=Math.max(...times)-Math.min(...times)>.1
     if(different&&!confirm('Lengths differ. Shorter tracks will end early. Keep all starts at 0:00?'))return
     load(buffers,labels,'Tracks');expand(true);$('modal').close()
     status(labels.length+' tracks · Start 0:00 · '+clock(length)+(different?' · Unequal lengths':''))
    }catch(e){msg.textContent=e.message}
    finally{controls.forEach(el=>el.disabled=false)}
   })
  }catch(e){panel.textContent=e.message}
 })
})
function renderMix(){const ctx=new OfflineAudioContext(2,Math.round(length*ac.sampleRate),ac.sampleRate);graph(ctx,tracks,0,0);return ctx.startRendering()}
function save(buf,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(wav(buf));a.download=name+'.wav';a.textContent='Save '+a.download
 popup('WAV ready','<p>16-bit PCM · '+buf.sampleRate+' Hz</p>');$('body').append(a);$('modal').onclose=()=>URL.revokeObjectURL(a.href)
}
click('dry',()=>save(tracks[selected].buf,'Studio-'+(selected+1)))
click('mix',()=>run(async()=>{if(!tracks.length)build();status('Rendering…');const b=await renderMix();status('Mix ready');save(b,'Studio-mix')}))

function resize(){width=innerWidth;height=innerHeight;let d=Math.min(devicePixelRatio,2);canvas.width=width*d;canvas.height=height*d;c.setTransform(d,0,0,d,0,0)}
resize();addEventListener('resize',resize)
function line(x,y,a,b,color){c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
function ring(x,y,r,h,color){c.strokeStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.stroke()}
const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
function frame(ms){
 requestAnimationFrame(frame);let t=position()
 if(live&&kind!=='Loop'&&t>=length){pause();pos=t=0}
 if(length){$('seek').value=t%length/length*1000;$('time').textContent=clock(t%length)+' / '+clock(length)}
 if(room)return;c.clearRect(0,0,width,height);if(!visible)return
 const W=width,H=height,cx=W/2,cy=H*.71,R=Math.min(W*.37,H*.48),compact=W<620
 for(let i=-8;i<=8;i++)line(cx+i*R*.09,cy-H*.085,cx+i*R*.19,cy+H*.16,'#8aedff30')
 for(let i=-4;i<=6;i++)line(cx-R*(1+i*.057),cy+i*.02*H,cx+R*(1+i*.057),cy+i*.02*H,'#8aedff27')
 c.shadowBlur=9;c.shadowColor='#78ecff'
 for(let r of [.12,.2,.46,.55,.82,1])ring(cx,cy,R*r,R*r*.24,r===.55?'#ffda92':'#9bffffbd')
 points=(tracks.length?tracks:names.map((label,i)=>({label,x:(i-2)*.37,y:[.48,.32,.51,.35,.49][i],z:.25}))).map((o,i)=>{
  const x=cx+o.x*W*.47,y=o.y*H,co=colors[i],floor=cy+(.5-o.z)*R*.23
  const n=live?.nodes[i];if(n)n.meter.getFloatTimeDomainData(n.samples)
  const amp=n?Math.max(...n.samples):0,r=Math.min(W*.069,H*.067)*(tracks.length>5?.64:1)*(1.21-Math.abs(o.z)*.42+amp*.5)
  c.save();c.globalAlpha=o.mute||tracks.some(a=>a.solo)&&!o.solo?.35:1;c.shadowColor=co
  line(x,y+r,x,floor,co+'90');ring(x,floor,r,.23*r,co);ring(x,floor,4,2,co)
  let g=c.createRadialGradient(x,y,0,x,y,r*1.55)
  for(let [v,a] of [[0,'#061b29da'],[.5,co+'42'],[.63,co+'bb'],[.66,co+'48'],[1,co+'00']])g.addColorStop(v,a)
  c.fillStyle=g;c.fillRect(x-r*1.6,y-r*1.6,r*3.2,r*3.2);ring(x,y,r,r,co);ring(x,y,r*1.48,r*.22,co+'77')
  for(let j=0;j<43;j++){let a=x+r*(j/22-1),h=r*(n?.samples[j*2]*3||.06*Math.sin(j*.6+ms*.001))*Math.sin(j/43*Math.PI);line(a,y-h,a,y+h,co)}
  c.shadowColor='#000';c.shadowBlur=5;c.fillStyle='white';c.textAlign='center';c.font='600 '+(compact?11:14)+'px system-ui'
  c.fillText(o.label,x,y-r-12,W*.19);c.restore();return {x,y,r}
 })
 c.shadowBlur=0
}
requestAnimationFrame(frame)
let drag=-1
canvas.onpointerdown=e=>{
 if(!visible)return
 drag=points.findIndex(p=>Math.hypot(e.clientX-p.x,e.clientY-p.y)<p.r+16)
 if(drag<0){$('strip').hidden=true;return}
 if(!tracks.length)build();canvas.setPointerCapture(e.pointerId);select(drag)
}
canvas.onpointermove=e=>{if(drag<0)return;let t=tracks[drag];t.x=clamp((e.clientX/width-.5)/.47,-.88,.88);t.y=clamp(e.clientY/height,.23,.62);$('pan').value=t.x*100;sync()}
canvas.onlostpointercapture=canvas.onpointercancel=()=>drag=-1
click('vr',()=>run(async()=>{
 if(!navigator.xr||!await navigator.xr.isSessionSupported('immersive-vr')){popup('Headset required','<p>Open this page in a WebXR headset browser. The spatial mixer also works here with headphones.</p>');return}
 if(seated)seat(false)
 const session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']})
 try{if(!tracks.length)build();$('strip').hidden=true;audio();const {enter}=await import('./vr.js?v=seat1');await enter(session,tracks,ac,()=>live,()=>live?.update(),toggle)}finally{try{await session.end()}catch{}}
}))

click('motion',()=>run(async()=>{
 if(!tracks.length)build()
 pause()
 const frame=document.createElement('iframe'),close=document.createElement('button')
 frame.title='Surround Studio · Motion editor';frame.allow='xr-spatial-tracking; fullscreen; autoplay'
 frame.style.cssText='position:fixed;top:48px;left:0;width:100%;height:calc(100dvh - 48px);border:0;background:#101820;z-index:12'
 close.style.cssText='position:fixed;top:0;left:0;width:100%;height:48px;z-index:13'
 close.textContent='‹ Back to room · Opening dry tracks…'
 const done=new Promise(resolve=>close.onclick=resolve)
 frame.src='../';document.body.append(frame,close)
 try{
  await Promise.race([done,(async()=>{
   for(let i=0;i<300&&frame.isConnected;i++){
    const app=frame.contentWindow.__studio
    if(app?.look.ready){
     await app.openTracks(tracks.map((t,i)=>new File([wav(t.buf)],t.label+'.wav',{type:'audio/wav'})))
     close.textContent='‹ Back to room · Save motion mixes here before leaving'
     return
    }
    await new Promise(ok=>setTimeout(ok,100))
   }
   close.textContent='‹ Back to room · Automatic track transfer unavailable'
  })()])
  await done
 }finally{frame.remove();close.remove()}
}))

function act(k){
 if(k==='lights'){room.lights();return}
 if(/^[sf]\d+$/.test(k)){if(tracks[+k.slice(1)])select(+k.slice(1));return}
 $(k).click()
}
function adjust(k,x,y,dy,point){
 const t=tracks[+k.slice(1)]
 if(!t)return
 if(point){t.x=clamp(point.x/3,-.88,.88);t.y=clamp(.5-point.y/2,.23,.62);t.z=clamp(-point.z/3.5,-1,1)}
 else if(k[0]==='f')t.vol=clamp(t.vol-dy*.012,0,1.5)
 else{t.x=clamp((x/innerWidth-.5)*2,-1,1);t.y=clamp(y/innerHeight,.23,.62)}
 if(!$('strip').hidden)select(+k.slice(1));else live?.update()
}
$('focus').disabled=true
import('./walk.js?v=seat1').then(({walk})=>{
 room=walk({canvas:$('room3d'),tracks:()=>tracks,live:()=>live,act,adjust,orient,isMix:()=>visible})
 document.body.classList.add('real')
 if(!tracks.length)build();setView(false);$('focus').disabled=false;$('seat').hidden=false
 status('Drag to look around · Tap a gold point · Pinch to move closer');$('transport').hidden=true
}).catch(e=>{
 console.warn(e);$('room3d').hidden=true;$('focus').hidden=$('labels').hidden=true;expand(true)
 status('3D unavailable · Using the accessible mixer')
})

import {encode,decode,library} from './projects.js?v=pack'
let promptInstall, projectTitle='',offline=false
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone
function installUI(){
 if(!$('installHint'))return
 $('installHint').textContent=(installed()?'App installed. ':promptInstall?'Install for quick access. ':'On iPhone, use Safari → Share → Add to Home Screen. On desktop, use the browser’s install menu. ')+(offline?'Core mixer ready offline. ':'Open online once to prepare offline use. ')+'Motion Studio may need internet.'
 $('installApp').hidden=installed()||!promptInstall
}
addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptInstall=event;installUI()})
addEventListener('appinstalled',()=>{promptInstall=null;installUI()})
if('serviceWorker' in navigator)navigator.serviceWorker.register('./offline.js',{scope:'./'}).then(async reg=>{
 const worker=reg.installing||reg.waiting||reg.active
 function update(){offline=!!reg.active&&reg.active.state==='activated';installUI()}
 worker?.addEventListener('statechange',update);update()
}).catch(()=>{})
click('projects',()=>{
 if(busy)return
 pause()
 if(!tracks.length)build()
 popup('Projects',`<div id=projectPanel>
 <label>Project name<input id=projectName maxlength=64></label>
 <nav><button class=primary id=saveVersion>Save version</button><button id=downloadSession>Prepare file</button><button id=openSession>Import file</button></nav>
 <input id=sessionFile type=file accept=".surround,application/octet-stream" hidden>
 <p id=diskMsg role=status></p><div id=ready></div>
 <p>Versions include audio, stem settings and loop patterns. They stay in this browser. Download a .surround file before clearing data or switching devices. Save motion recordings in Motion Studio.</p>
 <small>ON THIS DEVICE</small><div id=saves></div>
 <p id=installHint></p><button id=installApp hidden>Install Surround Studio</button></div>`)
 const input=$('projectName'),msg=$('diskMsg'),list=$('saves'),panel=$('projectPanel')
 input.value=projectTitle||kind+' · '+new Date().toLocaleDateString()
 let pending=false,url
 function cleanup(){if(url)URL.revokeObjectURL(url)}
 $('modal').addEventListener('close',cleanup,{once:true})
 const name=()=>input.value.trim()||'Untitled'
 const snapshot=()=>encode({tracks,kind,bpm,root,minor,steps})
 const task=async fn=>{
  if(pending)return
  pending=true;msg.textContent='Working…'
  try{await fn()}catch(e){msg.textContent=e.name==='QuotaExceededError'?'Device storage full. Use Prepare file instead.':e.message||'Could not complete that action.'}
  finally{pending=false}
 }
 async function restore(file,title){
  const p=await decode(file,audio())
  if(!panel.isConnected||!$('modal').open)return
  load(p.buffers,p.parts.map(t=>t.label),p.kind)
  tracks.forEach((t,i)=>{const {x,y,z,vol,solo,mute}=p.parts[i];Object.assign(t,{x,y,z,vol,solo,mute})})
  bpm=p.bpm;root=p.root;minor=p.minor;steps=p.steps;projectTitle=title
  $('modal').close();expand(true);status('Opened · '+title)
 }
 const open=(file,title)=>{if(confirm('Replace the current mix? Save any unsaved edits first.'))task(async()=>restore(await file(),title))}
 async function show(){
  try{
   const rows=await library('list');list.replaceChildren()
   if(!rows.length)list.textContent='No saved versions yet.'
   for(const row of rows.sort((a,b)=>b.date-a.date)){
    const section=document.createElement('section'),text=document.createElement('span'),read=document.createElement('button'),del=document.createElement('button')
    text.textContent=row.name+'\n'+new Date(row.date).toLocaleString()+' · '+(row.size/1048576).toFixed(1)+' MB'
    read.textContent='Open';read.onclick=()=>open(()=>library('open',row.id),row.name)
    del.textContent='Delete';del.onclick=()=>{if(confirm('Permanently delete this saved version of '+row.name+'?'))task(async()=>{await library('remove',row.id);msg.textContent='Version deleted';await show()})}
    section.append(text,read,del);list.append(section)
   }
  }catch{list.textContent='Local storage unavailable. Use Prepare file to keep a copy.'}
 }
 click('saveVersion',()=>task(async()=>{
  const file=snapshot(),date=Date.now(),id=crypto.randomUUID(),title=name()
  await library('save',id,{id,name:title,file,date,size:file.size})
  projectTitle=title;msg.textContent='Version saved on this device.';await show()
 }))
 click('downloadSession',()=>task(async()=>{
  cleanup();url=URL.createObjectURL(snapshot());const a=document.createElement('a')
  a.href=url;a.download=name().replace(/[^a-z0-9 _-]/gi,'_')+'.surround';a.textContent='Download '+a.download
  $('ready').replaceChildren(a);msg.textContent='File ready. Tap the link to save it.'
 }))
 click('openSession',()=>$('sessionFile').click())
 $('sessionFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)open(()=>f,f.name.replace(/\.surround$/i,''))}
 click('installApp',async()=>{const event=promptInstall;if(event){promptInstall=null;await event.prompt();installUI()}})
 installUI();show()
})
