import * as T from '/science/matter/optics/vendor/three-0.160.0/three.module.min.js'
export function furnish(scene){
 const root=new T.Group();scene.add(root)
 const black=0x111419,steel=0x414754,oak=0x935331,brass=0xe7a760,gold=0xffdea2,ice=0x89ffff
 const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(.5,.5,1,32),mats=new Map(),hits=[],screens=[],faders=[],leds=[]
 const mat=(color,lit=false)=>{
  if(typeof color==='object')return color
  const key=color+' '+lit
  if(!mats.has(key))mats.set(key,lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.54,metalness:color===steel?.57:.08}))
  return mats.get(key)
 }
 function mesh(parent,geo,x,y,z,w,h,d,color,lit=false){
  let o=new T.Mesh(geo,mat(color,lit));parent.add(o);o.position.set(x,y,z);o.scale.set(w,h,d);return o
 }
 const box=(...a)=>mesh(a[0],cube,...a.slice(1)),disk=(p,x,y,z,r,h,color)=>mesh(p,cyl,x,y,z,r,h,r,color)
 function group(x,y,z,key,label){
  const p=new T.Group();root.add(p);p.position.set(x,y,z)
  if(key){hits.push(p);p.userData={key,label}}return p
 }
 // Procedural timber with grain running down the long axis.
 const grain=document.createElement('canvas');grain.width=512;grain.height=128
 const gc=grain.getContext('2d')
 for(let j=0;j<128;j++){gc.fillStyle='hsl(24,44%,'+(25+Math.random()*13)+'%)';gc.fillRect(0,j,512,1)}
 const tex=new T.CanvasTexture(grain);tex.colorSpace=T.SRGBColorSpace;const wood=new T.MeshStandardMaterial({map:tex})
 root.add(new T.HemisphereLight(0xffe8cc,0x758699,1.04))
 const lamp=new T.PointLight(0xffcb84,17,7);lamp.position.set(0,2.47,-1.58);root.add(lamp)
 const glow=new T.PointLight(0x81dfff,1.7,3);glow.position.set(0,1.45,-1.53);root.add(glow)
 // Bake soft contact shadows, wall washes and fabric weave into shared maps once.
 function surface(w,h,paint){
  const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h
  paint(sheet.getContext('2d'),w,h)
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshBasicMaterial({map})
 }
 function pool(g,x,y,w,h,color){
  g.save();g.translate(x,y);g.scale(w,h)
  const gradient=g.createRadialGradient(0,0,0,0,0,1)
  gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent')
  g.fillStyle=gradient;g.fillRect(-1,-1,2,2);g.restore()
 }
 const rug=surface(768,768,(g,w,h)=>{
  g.fillStyle='#19191b';g.fillRect(0,0,w,h)
  pool(g,384,20,500,495,'#98765688')
  pool(g,384,420,390,345,'#24394c99')
  for(let i=0;i<26000;i++){
   g.fillStyle=i%2?'#00000022':'#ffffff0c';g.fillRect(Math.random()*w,Math.random()*h,3,2)
  }
  for(let j of [7,14,31,35]){g.strokeStyle='#b6925e75';g.strokeRect(j,j,w-j*2,h-j*2)}
  for(let x of [148,620])pool(g,x,32,120,161,'#000000ef')
 })
 const fabric=surface(256,512,(g,w,h)=>{
  g.fillStyle='#14161a';g.fillRect(0,0,w,h)
  pool(g,128,0,245,380,'#d7974a63')
  for(let i=0;i<h;i+=3){g.fillStyle='#00000030';g.fillRect(0,i,w,1)}
  for(let i=0;i<w;i+=3){g.fillStyle='#ffffff07';g.fillRect(i,0,1,h)}
  for(let j=0;j<9;j++){g.strokeStyle='#00000012';g.strokeRect(j,j,w-j*2,h-j*2)}
 })
 const rear=surface(1024,512,(g,w,h)=>{
  g.fillStyle='#101319';g.fillRect(0,0,w,h)
  for(const x of [190,512,834])pool(g,x,36,260,420,'#ffc37aa6')
  pool(g,512,395,460,180,'#46738377')
 })
 box(root,0,1.7,4.94,7,3.6,.12,rear)
 box(root,0,3.12,4.72,6.16,.024,.05,gold,true)
 // Rear listening bench and a staggered walnut diffuser.
 for(let i=-10;i<=10;i++){
  const depth=.09+((i*i+7)%13)*.017
  box(root,i*.153,2.07,4.84-depth/2,.143,1.52,depth,i%4?wood:oak)
 }
 for(const side of [-1,1]){
  box(root,side*2.36,1.9,4.72,.9,2.37,.17,fabric)
  box(root,side*1.8,1.92,4.68,.016,2.32,.045,ice,true)
  box(root,side*1.77,.56,4,.2,.68,.98,wood)
 }
 box(root,0,.24,4,3.42,.34,.94,black)
 box(root,0,.29,3.51,3.32,.014,.02,gold,true)
 for(let i=-1;i<=1;i++){
  box(root,i*1.1,.5,3.95,1.085,.19,.87,fabric)
  box(root,i*1.1,.86,4.32,1.085,.63,.2,fabric).rotation.x=.12
 }
 for(let z of [-2,0,2,4]){
  box(root,0,3.35,z,6.3,.12,.14,black)
  for(let x of [-2.2,2.2])disk(root,x,3.278,z,.105,.025,gold).material=mat(gold,true)
 }
 box(root,0,1.7,-3.45,7,3.6,.12,0x302e2c)
 box(root,0,3.44,.8,7,.1,8.6,0x100f0e,true);for(let j=-15;j<=15;j++)box(root,j*.156,3.305,-.7,.083,.15,4.72,0x382418,true)
 for(let i=-10;i<=10;i++)box(root,i*.332,-.045,.8,.33,.09,8.6,wood)
 box(root,0,.005,.55,4.65,.02,4.8,rug)
 for(let i=-3;i<=3;i++)box(root,i*.835,1.9,-3.32,.77,2.01,.14,fabric)
 box(root,0,3.12,-3.24,6.4,.025,.06,gold,true)
 for(let sign of [-1,1]){
  box(root,sign*3.26,1.7,.8,.1,3.5,8.5,black)
  for(let j=0;j<44;j++)box(root,sign*3.16,1.7,-3.2+j*.181,.11,3.4,.102,j%3?oak:0x65391f)
  for(let j=0;j<3;j++)box(root,sign*3,1.78,-1.95+j*2.12,.18,1.86,.97,fabric)
  box(root,sign*3,3.13,.6,.05,.04,8,gold,true)
  box(root,sign*1.43,.44,-2.09,.12,.88,1.38,black)
  const speaker=group(sign*1.37,1.37,-2.52,sign===1?'view':'play',sign===1?'Spatial mix':'Play / pause');speaker.rotation.y=-sign*.29
  box(speaker,0,0,0,.42,.65,.37,black)
  for(const [y,r] of [[-.09,.32],[.184,.145]]){
   for(const [k,color] of [[1,brass],[.92,black],[.76,steel],[.61,0x141619],[.29,black]]){
    disk(speaker,0,y,.208-k*.02,r*k,.018,color).rotation.x=Math.PI/2
   }
  }
  const screen=group(sign*.558,1.43,-2.44,sign<0?'add':'motion',sign<0?'Import stems':'Motion studio');screen.rotation.y=-sign*.14
  box(screen,0,-.24,0,.085,.4,.06,steel);box(screen,0,0,0,1.088,.631,.072,black)
  const el=document.createElement('canvas');el.width=640;el.height=360
  const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace
  const display=new T.MeshBasicMaterial({map})
  box(screen,0,0,.04,1.045,.585,.005,display);screens.push({g:el.getContext('2d'),map})
 }
 const light=group(0,2.55,-3.13,'lights','Room lights')
 box(light,0,0,0,1.68,.385,.085,black)
 const logo=document.createElement('canvas');logo.width=960;logo.height=190
 const ctx=logo.getContext('2d');ctx.fillStyle='#111419';ctx.fillRect(0,0,960,190);ctx.fillStyle='#ffda9c';ctx.font='50px Georgia';ctx.textAlign='center';ctx.fillText('S U R R O U N D    /    0 1',480,112)
 const brand=new T.CanvasTexture(logo);brand.colorSpace=T.SRGBColorSpace
 box(light,0,0,.045,1.63,.33,.005,new T.MeshBasicMaterial({map:brand}))
 for(const x of [-1.5,1.5]){
  const wash=new T.PointLight(0xffb465,2.7,2.15);wash.position.set(x,2.82,-2.88);root.add(wash)
  disk(root,x,3.17,-2.85,.2,.03,gold).material=mat(gold,true)
 }
 box(root,0,.86,-2.09,3.64,.1,1.62,wood);box(root,0,1,-2.56,3.42,.09,.62,wood)
 for(let i=0;i<5;i++){
  const strip=group((i-2)*.28,1.042,-1.97,'f'+i,'Channel '+(i+1));strip.rotation.x=.24
  box(strip,0,0,0,.274,.086,.63,0x282c31)
  box(strip,0,.046,.087,.021,.01,.316,black)
  const knob=box(strip,0,.069,0,.115,.043,.057,0xc3bbb2)
  faders.push(knob)
  for(let j=0;j<3;j++)disk(strip,(j-1)*.085,.082,-.206,.059,.078,j===1?brass:black)
  leds.push(box(strip,0,.048,-.11,.196,.012,.026,i%2?gold:ice,true))
 }
 const keys=group(0,.94,-1.476,'make','Compose')
 box(keys,0,0,0,1.65,.075,.274,black)
 for(let j=0;j<28;j++){
  box(keys,(j-13.5)*.056,.047,0,.053,.025,.235,0xf3f0df)
  if(![2,6].includes(j%7))box(keys,(j-13)*.056,.074,-.046,.035,.035,.135,black)
 }
 for(const sign of [-1,1]){
  const panel=group(sign*1.225,.99,-1.788,sign<0?'add':'mix',sign<0?'Load stems':'Export WAV');panel.rotation.x=.19;panel.rotation.y=-sign*.16
  box(panel,0,0,0,.745,.12,.654,black)
  for(let k of [-1,1])box(panel,k*.376,0,0,.04,.18,.668,wood)
  for(let i=0;i<24;i++){
   const x=(i%6-2.5)*.112,z=(Math.floor(i/6)-1.5)*.142
   if(i<12)disk(panel,x,.094,z,.066,.072,steel)
   else box(panel,x,.073,z,.087,.026,.096,i%5===0?gold:i%3===0?ice:steel,i%3===0||i%5===0)
  }
 }
 let last=-100
 function refresh(ms,tracks,live){
  if(ms-last<66)return;last=ms
  faders.forEach((o,i)=>{const t=tracks[i];o.position.z=.232-(t?.vol||0)*.19;leds[i].visible=!!t&&!t.mute})
  screens.forEach(({g,map},side)=>{
   g.fillStyle='#061521';g.fillRect(0,0,640,360)
   g.fillStyle='#ffe4ac';g.font='bold 24px system-ui';g.fillText(side?'02     /     MOTION STUDIO':'01     /     STEM IMPORT',24,46)
   tracks.forEach((t,i)=>{
    const y=82+i*Math.min(54,265/tracks.length),n=live?.nodes[i];if(n)n.meter.getFloatTimeDomainData(n.samples)
    g.fillStyle=i%2?'#ffc779':'#83ecef';g.font='20px system-ui';g.fillText(t.label.slice(-12),24,y+8,145)
    if(side){g.fillRect(180,y,410,2);g.beginPath();g.arc(385+190*t.x,y,10,0,7);g.fill()}
    else for(let k=0;k<106;k++){const h=Math.min(130/tracks.length,24,1+Math.abs(n?n.samples[k]:t.buf.getChannelData(0)[Math.floor(k*t.buf.length/106)])*95);g.fillRect(180+k*4,y-h,2,2*h)}
   });map.needsUpdate=true
  })
 }
 return {root,hits,refresh,lights(){lamp.intensity=lamp.intensity>5?1:17}}
}