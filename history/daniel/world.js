import * as T from './three.js';
export function district(scene){
let seed=4670;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),r=(a,b)=>a+(b-a)*rand(),pick=a=>a[Math.floor(rand()*a.length)],{sin,cos,PI}=Math;
const G=new T.BoxGeometry(),cyl=new T.CylinderGeometry(.45,.55,1,20),pot=new T.LatheGeometry([[0,0],[.26,.02],[.47,.31],[.5,.6],[.39,.78],[.21,.9],[.24,.98],[.23,1],[.17,.99],[.14,.8],[0,.68]].map(p=>new T.Vector2(...p)),24),batches=new Map(),obj=new T.Object3D(),walls=[],mesh=[],water=[];
let earth=['#cf9c6b','#d8af7b','#d7a770','#e1ba87','#c79763','#e2b487'],wood='#775134';
const plain=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.87});
function texture(size,draw){let c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;return t}
// Procedural colour and relief maps keep the lesson self-contained.
const reliefCanvas=document.createElement('canvas');reliefCanvas.width=reliefCanvas.height=1024;const relief=reliefCanvas.getContext('2d');relief.fillStyle='#303030';relief.fillRect(0,0,1024,1024);
let bricks=texture(1024,(c,S)=>{
 c.fillStyle='#827b6f';c.fillRect(0,0,S,S);
 for(let row=0;row<16;row++)for(let col=-1;col<8;col++){
  let x=col*128+(row%2)*64,y=row*64,sh=Math.floor(r(185,230));
  c.fillStyle=`rgb(${sh},${sh-3},${sh-10})`;c.fillRect(x+3,y+3,122,58);
  relief.fillStyle='#d0d0d0';relief.fillRect(x+4,y+4,120,56);relief.fillStyle='#f0f0f0';relief.fillRect(x+7,y+7,114,48);
  c.fillStyle='#ffffff24';c.fillRect(x+5,y+4,116,2);c.fillStyle='#37291c30';c.fillRect(x+4,y+58,120,3);
  if(rand()<.28){c.strokeStyle='#746c5d66';c.lineWidth=1;c.beginPath();c.moveTo(x+35,y+4);c.lineTo(x+31,y+24);c.lineTo(x+42,y+35);c.stroke()}
 }
 for(let i=0;i<50000;i++){let x=rand()*S,y=rand()*S,v=r(1,3);c.fillStyle=rand()<.5?'#ffffff15':'#47382820';c.fillRect(x,y,v,v);relief.fillStyle=rand()<.5?'#eeeeee20':'#22222220';relief.fillRect(x,y,v,v)}
});
const bump=new T.CanvasTexture(reliefCanvas);bump.wrapS=bump.wrapT=T.RepeatWrapping;
function masonry(mat){mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
vec2 uvw=vec2(abs(normal.z)>.5?wp.x:wp.z,abs(normal.y)>.5?wp.x:wp.y)/5.;
vMapUv=uvw;vBumpMapUv=uvw;`)};return mat}
const brick=masonry(new T.MeshStandardMaterial({map:bricks,bumpMap:bump,bumpScale:.12,roughness:.88}));
const glaze=masonry(new T.MeshPhysicalMaterial({map:bricks,bumpMap:bump,bumpScale:.045,roughness:.27,metalness:.05,clearcoat:.6,clearcoatRoughness:.2}));
let grain=texture(512,(c,S)=>{c.fillStyle='#ddd1b7';c.fillRect(0,0,S,S);for(let j=0;j<600;j++){let x=r(0,S);c.strokeStyle=pick(['#745b3220','#ffffff19','#6b4d2528']);c.lineWidth=r(.3,2);c.beginPath();c.moveTo(x,0);for(let y=0;y<=S;y+=16)c.lineTo(x+sin(y*.024+j)*r(1,4),y);c.stroke()}});
let grainBump=grain.clone();grainBump.colorSpace=T.NoColorSpace;
const timber=new T.MeshStandardMaterial({map:grain,bumpMap:grainBump,bumpScale:.045,roughness:.64});
const bronze=new T.MeshStandardMaterial({metalness:.82,roughness:.28,envMapIntensity:1.2});
let stoneTex=texture(512,(c,S)=>{c.fillStyle='#dcd8cc';c.fillRect(0,0,S,S);for(let i=0;i<24000;i++){c.fillStyle=pick(['#7b6b4e15','#ffffff28','#433d321a']);let n=r(1,4);c.fillRect(rand()*S,rand()*S,n,n)}});
let stoneBump=stoneTex.clone();stoneBump.colorSpace=T.NoColorSpace;
const stoneSurface=new T.MeshStandardMaterial({map:stoneTex,bumpMap:stoneBump,bumpScale:.065,roughness:.9});
let weave=texture(256,(c,S)=>{c.fillStyle='#e0d9c9';c.fillRect(0,0,S,S);for(let j=0;j<S;j+=4){c.fillStyle='#fff5';c.fillRect(j,0,1,S);c.fillStyle='#392b1940';c.fillRect(0,j,S,1)}});
let weaveBump=weave.clone();weaveBump.colorSpace=T.NoColorSpace;
const textile=new T.MeshStandardMaterial({map:weave,bumpMap:weaveBump,bumpScale:.016,roughness:1,side:T.DoubleSide});
let shade=new T.MeshBasicMaterial({map:texture(128,(c,S)=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#401909aa');g.addColorStop(.55,'#48231366');g.addColorStop(1,'#46201000');c.fillStyle=g;c.fillRect(0,0,S,S)}),transparent:true,depthWrite:false}),plane=new T.PlaneGeometry();
function put(g,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,m=plain){
if(m===plain||m===stoneSurface){if(color===wood)m=timber;else if(color==='#d9ab59'||color==='#ffc458')m=bronze;else if(color==='#204b81')m=glaze;else if(color==='#7d3940')m=textile;}
let key=g.uuid+m.uuid+active;if(!batches.has(key))batches.set(key,{g,m,a:[],station:active});
obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();batches.get(key).a.push([obj.matrix.clone(),new T.Color(color)])}
function box(x,y,z,w,h,d,color,ry=0,rx=0,rz=0,m=stoneSurface){put(G,x,y+h/2,z,w,h,d,color,rx,ry,rz,m)}
function wall(x,y,z,w,h,d,col){box(x,y,z,w,h,d,col,0,0,0,col==='#204b81'?glaze:brick);if(y<1.7&&z>-32)walls.push([x-w/2,x+w/2,z-d/2,z+d/2])}
function ao(x,z,w,d,y=.025){put(plane,x,y,z,w,d,1,0xffffff,-PI/2,0,0,shade)}
function jar(x,z,s,y=0){put(pot,x,y,z,s*.77,s,s*.77,pick(['#b35631','#b97545','#d38a50','#944228']));put(cyl,x,y+s*.94,z,s*.4,.015,s*.4,'#392119');ao(x,z,s*1.9,s*1.6,y+.03)}
function ground(x,z,w,d,h,col){box(x,-2,z,w,2+h,d,col)}
let sand=texture(512,(c,S)=>{c.fillStyle='#dfb783';c.fillRect(0,0,S,S);for(let j=0;j<11000;j++){c.fillStyle=rand()<.65?'#a56c3630':'#fff0bc30';c.fillRect(rand()*S,rand()*S,r(1,9),r(1,5))}});
sand.repeat.set(17,17);let soil=new T.MeshStandardMaterial({map:sand,bumpMap:stoneBump,bumpScale:.055,roughness:1});
function land(x,z,w,d){put(G,x,-1,z,w,2,d,0xffffff,0,0,0,soil)}
// A narrative courtyard, not a surveyed plan of ancient Babylon.

const blue='#204b81', gold='#d9ab59', cream='#e7c28d';
let active=-1,parts=Array.from({length:5},()=>[]),dynamic=Array.from({length:5},()=>[]),states=[false,false,false,false,false];
land(0,0,220,220);
const sphere=new T.SphereGeometry(1,20,14);
function ell(x,y,z,w,h,d,col){put(sphere,x,y,z,w,h,d,col)}
function label(text,x,y,z,w=5,col='#fff0c6'){
 let c=document.createElement('canvas');c.width=1024;c.height=256;let g=c.getContext('2d');g.fillStyle=col;g.font='600 72px Georgia';g.textAlign='center';g.textBaseline='middle';g.fillText(text,512,128,990);
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;let m=new T.Mesh(new T.PlaneGeometry(w,w/4),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));m.position.set(x,y,z);scene.add(m);if(active>=0)parts[active].push(m);m.userData.paint=(s)=>{g.clearRect(0,0,1024,256);g.shadowColor=col;g.shadowBlur=8;g.fillStyle=col;g.textAlign='left';g.font='600 64px Georgia';g.fillText(s,22,128,980);tex.needsUpdate=true};return m;
}
function dyn(g,mat,x,y,z){let o=new T.Mesh(g,mat);o.castShadow=o.receiveShadow=true;o.position.set(x,y,z);scene.add(o);if(active>=0){parts[active].push(o);dynamic[active].push(o)}return o}
function pillar(x,z,h=6){put(cyl,x,h/2,z,.65,h,.65,cream);box(x,0,z,1,.28,1,gold);box(x,h-.2,z,.9,.3,.9,gold)}
function rosette(x,y,z,size=.23){
 for(let i=0;i<8;i++){let a=i*PI/4;put(sphere,x+cos(a)*size*.68,y+sin(a)*size*.68,z,size*.28,size*.16,.035,gold,0,0,a)}ell(x,y,z+.02,size*.2,size*.2,.04,'#f5db92')
}
function hanging(x,z,height,width,color){
 const geo=new T.PlaneGeometry(width,height,32,24),v=geo.attributes.position;
 for(let i=0;i<v.count;i++){let u=v.getX(i)/width+.5,y=v.getY(i);v.setZ(i,sin(u*PI*12)*.11+cos(y*.8)*.03)}geo.computeVertexNormals();
 const mat=textile.clone();mat.color.set(color);let o=dyn(geo,mat,x,height/2+.22,z);o.castShadow=true;return o;
}
function room(x,z,w,d,h=5){
 wall(x,0,z-d/2,w,h,.55,cream);for(let k of [-1,1]){if(active===4&&k===-1){wall(x+k*w/2,0,z,.55,2.2,d,cream);for(let q of [-1,1])wall(x+k*w/2,2.2,z+q*3.5,.55,h-2.2,3,cream);wall(x+k*w/2,4.7,z,.55,h-4.7,4,cream)}else wall(x+k*w/2,0,z,.55,h,d,cream)}
 for(let y of [.3,h-.55])box(x,y,z-d/2+.3,w,.18,.08,blue);
 box(x,.01,z,w,.08,d,'#c6a77c');
 for(let i=0;i<6;i++)box(x+(i-2.5)*w/6,h,z-d/2,w/9,.55,.65,cream);
 for(let k of [-1,1])pillar(x+k*(w/2-1),z+d/2,4.7);
 ao(x,z,w*1.05,d*1.05,.12);
 for(let k of [-1,1]){
  for(let j=0;j<4;j++){let zz=z-d/2+1+j*(d-2)/3;box(x+k*(w/2-.34),.2,zz,.33,h-.2,.42,cream);box(x+k*(w/2-.42),.3,zz,.4,.2,.63,'#baa07b')}
  box(x+k*(w/2-.3),h-.3,z,.65,.25,d+.6,cream);
 }
 for(let j=-3;j<=3;j++){let xx=x+j*w/8;box(xx,.2,z-d/2+.34,.32,h-.7,.2,cream);box(xx,h-.7,z-d/2+.43,.54,.2,.28,'#c7ab7b')}
 box(x,.12,z-d/2+.5,w,.24,.48,'#ad9371');
 for(let k of [-1,1])box(x+k*(w/2-.5),.12,z,.48,.24,d,'#ad9371');

}
function table(x,z,w=5,d=2,col=wood){ao(x,z,w*1.2,d*1.5,.13);for(let j=0;j<5;j++)box(x,1.05,z+(j-2)*d/5,w,.22,d/5-.015,col);for(let k of [-1,1])box(x,.87,z+k*(d/2-.1),w-.2,.2,.12,'#9d713b');for(let i of [-1,1])for(let j of [-1,1])box(x+i*(w/2-.3),0,z+j*(d/2-.25),.22,1.08,.22,wood);walls.push([x-w/2,x+w/2,z-d/2,z+d/2]);}
const cupGeo=new T.LatheGeometry([[0,0],[.14,0],[.14,.03],[.045,.05],[.04,.15],[.12,.2],[.17,.32],[.17,.34],[.145,.34],[.14,.24],[.08,.19],[0,.19]].map(p=>new T.Vector2(...p)),24);
function cup(x,z,y=1.32){put(cupGeo,x,y-.06,z,1,1,1,gold);put(new T.CircleGeometry(.13,20),x,y+.22,z,1,1,1,'#3a2118',-PI/2)}
const bowlGeo=new T.LatheGeometry([[0,0],[.24,0],[.34,.06],[.39,.13],[.37,.15],[.31,.09],[.2,.035],[0,.035]].map(p=>new T.Vector2(...p)),24);
function plate(x,z,y=1.3){put(bowlGeo,x,y-.03,z,1,1,1,'#ddd0af')}
const clothGeo=new T.LatheGeometry([[.31,0],[.34,.08],[.27,.5],[.22,.9],[.31,1.16],[.25,1.31],[.1,1.36]].map(a=>new T.Vector2(...a)),32);
{
 let pos=clothGeo.attributes.position;
 for(let i=0;i<pos.count;i++){let x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i),a=Math.atan2(z,x),f=1+.05*sin(a*13+y*3)*(1-y/1.7);pos.setXYZ(i,x*f,y,z*f)}clothGeo.computeVertexNormals();
}
// Instancing preserves shaped geometry while reducing mobile draw calls.
function compactModel(group){
 const buckets=new Map();for(let o of [...group.children]){if(!o.isMesh)continue;o.updateMatrix();let k=o.geometry.uuid+o.material.uuid;if(!buckets.has(k))buckets.set(k,{g:o.geometry,m:o.material,a:[]});buckets.get(k).a.push(o.matrix.clone());group.remove(o)}
 for(let {g,m,a} of buckets.values()){let o=new T.InstancedMesh(g,m,a.length);a.forEach((mat,j)=>o.setMatrixAt(j,mat));o.castShadow=o.receiveShadow=true;group.add(o)}return group;
}
function figure(x,y,z,col='#e2d0a6',luminous=false){
 if(active===1&&!luminous)col=x<15?'#c7b99b':x>17?'#8a9b96':'#c4a477';
 let group=new T.Group(),cloth=textile.clone();cloth.color.set(col);if(luminous){cloth.emissive=new T.Color('#ffe5b6');cloth.emissiveIntensity=.55}
 const skin=new T.MeshStandardMaterial({color:luminous?'#d3b28d':'#aa7752',roughness:.84}),hair=new T.MeshStandardMaterial({color:'#30241e',roughness:1}),leather=new T.MeshStandardMaterial({color:'#604331',roughness:.85});
 const part=(g,px,py,pz,sx,sy,sz,m)=>{let o=new T.Mesh(g,m);o.position.set(px,py,pz);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=true;group.add(o);return o};
 const limb=(a,b,r1,r2,m)=>{let start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(start);let o=new T.Mesh(new T.CylinderGeometry(r2,r1,dir.length(),12),m);o.position.copy(start.add(end).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());o.castShadow=true;group.add(o)};
 part(clothGeo,0,.08,0,.94,1.12,.88,cloth);
 for(let k of [-1,1]){
  part(sphere,k*.13,.06,.06,.105,.055,.19,leather);
  part(sphere,k*.265,1.35,0,.115,.135,.12,cloth);
  limb([k*.27,1.36,0],[k*.38,1.08,.035],.105,.085,cloth);
  limb([k*.38,1.08,.035],[k*.34,.86,.1],.085,.062,cloth);
  part(sphere,k*.34,.82,.11,.052,.078,.035,skin);
  for(let j=0;j<4;j++)part(sphere,k*.34+(j-1.5)*.021,.755,.11,.012,.04,.014,skin);
  part(sphere,k*.34-k*.052,.82,.13,.023,.043,.023,skin);
  part(sphere,k*.139,1.76,0,.033,.05,.028,skin)
 }
 part(cyl,0,1.59,0,.15,.12,.15,skin);
 part(sphere,0,1.77,.012,.145,.17,.14,skin);
 part(sphere,0,1.86,-.025,.151,.105,.143,hair);
 part(sphere,0,1.675,.092,.103,.072,.058,hair);
 part(sphere,0,1.76,.149,.025,.044,.036,skin);
 for(let k of [-1,1]){
  part(sphere,k*.055,1.805,.135,.014,.008,.008,hair);
  let brow=part(sphere,k*.055,1.833,.136,.032,.008,.009,hair);brow.rotation.z=k*.08;
 }
 let belt=part(new T.TorusGeometry(.214,.025,6,24),0,.99,0,1,1,.9,leather);belt.rotation.x=PI/2;
 let sashMat=textile.clone();sashMat.color.set(luminous?'#e6c471':x<15?'#526c76':'#786442');
 let sash=part(new T.BoxGeometry(.13,1.16,.025),.11,.94,.215,1,1,1,sashMat);sash.rotation.z=.13;
 compactModel(group);group.position.set(x,y,z);scene.add(group);parts[active].push(group);return group;
}
// The old canals, crop fields, dock and village grid are gone.
for(let i=-20;i<=20;i++)for(let j=-25;j<=24;j++){
 if(Math.abs(i)>4&&Math.abs(j-1)>3)continue;
 box(i*1.4,.015,j*1.4,1.36,.08,1.36,pick(['#c8ae89','#dac19c','#bfa27c']));
}
// A distant river establishes the Babylonian setting without directing the lesson.
let waterMat=new T.MeshPhongMaterial({color:'#397b8a',shininess:65});let river=new T.Mesh(new T.PlaneGeometry(13,200),waterMat);river.rotation.x=-PI/2;river.position.set(-48,.02,0);scene.add(river);
for(let z=-60;z<60;z+=4)wall(-40,0,z,1.4,1.2,3.9,'#a78963');
// Monumental northern city wall and glazed entry.
for(let k of [-1,1]){
 wall(k*10,0,-42,9,14,7,blue);for(let j=-3;j<=3;j++)box(k*10+j*1.2,14,-42,.8,.9,7,blue);
 wall(k*28,0,-44,27,8,3,cream);
 for(let y of [1,3,11,13])box(k*10,y,-38.45,9,.16,.12,gold);
 for(let row=0;row<3;row++)for(let j=-2;j<=2;j++)box(k*10+j*1.6,4+row*2.4,-38.4,.6,.6,.13,gold,0,0,PI/4);
}
wall(0,8,-42,11,4,6,blue);box(0,11.6,-38.9,11,.2,.14,gold);
// Far skyline, kept outside the walkable teaching district.
for(let i=0;i<65;i++){
 let x=r(-30,37),z=r(-76,-53),h=r(3,7);wall(x,0,z,r(3,6),h,r(3,6),pick(earth));
}
const leaf=new T.BufferGeometry(),leafVerts=[];
for(let j=0;j<15;j++){let a=j/15,b=a+.059;for(let side of [-1,1]){let p=t=>[t,sin(t*2.6)*.34-t*t*.22,0],q=t=>[t+.065,p(t)[1]-.04,side*(.02+sin(t*PI)*.14)];leafVerts.push(...p(a),...q(a),...p(b),...p(b),...q(a),...q(b))}}
leaf.setAttribute('position',new T.Float32BufferAttribute(leafVerts,3));leaf.computeVertexNormals();
for(let [x,z] of [[-29,-28],[-28,-1],[-28,24],[29,-27],[28,1],[29,24],[1,24]]){
 ao(x,z,4,4);for(let j=0;j<16;j++)put(cyl,x,j*.34+.17,z,.43-j*.008,.36,.43,pick(['#715238','#8a6748','#a08155']));
 for(let j=0;j<18;j++){let a=j*2.4,s=r(2.5,3.7);put(leaf,x,5.5,z,s,s,s,pick(['#526c34','#7c8e49','#455e31']),0,a,r(-.25,.2)+j*.027)}
}
// 1. Royal service and the ten-day test.
active=0;room(-16,-13,15,12,6.2);
for(let j=0;j<3;j++)box(-16,.08+j*.24,-16,5-j*.65,.24,3.7-j*.35,cream);
box(-16,.8,-16,2.3,.36,1.8,blue);box(-16,1.1,-16.8,2.3,2.5,.3,blue);
for(let k of [-1,1]){box(-16+k*1.1,1,-16, .2,1.3,1.8,gold);ell(-16+k*1.1,2.38,-15.2,.23,.23,.23,gold)}
box(-16,3.6,-16.8,2.45,.17,.4,gold);
table(-16,-10,8,2.1);for(let x of [-19,-17,-15,-13]){plate(x,-10);cup(x,-10.65)}
let food=[],pulse=[];const beanGeo=new T.SphereGeometry(.07,8,6),beanMats=[new T.MeshStandardMaterial({color:'#82944d',roughness:.9}),new T.MeshStandardMaterial({color:'#a4a15a',roughness:.9})];
for(let x of [-19,-17,-15,-13]){
 let m=dyn(new T.SphereGeometry(.3,10,8),new T.MeshStandardMaterial({roughness:.9,color:'#874329'}),x,1.48,-10);m.scale.set(1,.55,.7);food.push(m);
 let beans=new T.Group();beans.visible=false;parts[0].push(beans);scene.add(beans);pulse.push(beans);
 for(let j=0;j<15;j++){let bean=new T.Mesh(beanGeo,beanMats[j%2]);bean.scale.set(1,.65,1.4);bean.position.set(x+r(-.25,.25),1.38+r(0,.06),-10+r(-.25,.25));beans.add(bean)}compactModel(beans);
}
for(let j=-3;j<=3;j++)box(-16+j*1.4,4.25,-18.68,.35,.35,.06,gold,0,0,PI/4);
for(let x of [-22,-10]){jar(x,-16,1.1);jar(x+.7,-15.5,.72)}
for(let j=0;j<7;j++)box(-16,.11,-16+j*.9,2.6,.025,.85,j%2?blue:'#c5a66d');
for(let k of [-1,1]){box(-16+k*1.06,1.15,-16.6,.1,2.35,.11,gold);for(let j=0;j<6;j++)box(-16+k*1.05,1.32+j*.34,-16.5,.14,.14,.08,gold,0,0,PI/4)}
for(let j=-3;j<=3;j++){put(new T.TorusGeometry(.1,.022,6,12),-16+j*.3,3.43,-16.6,1,1,1,gold)}
// Decorative court furnishings are illustrative.
for(let k of [-1,1]){
 let x=-16+k*4.4;box(x,.35,-18.25,2.8,4.3,.14,blue);for(let yy of [.4,4.5])box(x,yy,-18.13,2.85,.08,.08,gold);
 for(let row=0;row<3;row++)for(let j=-1;j<=1;j++)rosette(x+j*.75,1.3+row*.95,-18.1,.22);
 hanging(-16+k*6.6,-17.5,4.8,1.2,k===1?'#723a36':'#967b43');
 figure(-16+k*5.5,.13,-13,k===1?'#9caaab':'#d2ba91');
}
for(let j=0;j<5;j++){let x=-18+j*.95;put(bowlGeo,x,1.3,-10.7,.38,.38,.38,gold)}
label('ROYAL COURT',-16,5.3,-17.95,9);
// 2. The furnace, represented as a cutaway narrative setting.
active=1;
box(16,0,-14,12,.2,10,'#776049');
for(let k of [-1,1])wall(16+k*4,0,-14,1.3,7.2,7,'#9d6745');
wall(16,0,-17.5,9.3,7.2,1.1,'#9d6745');wall(16,6.2,-10.5,9.3,1.2,1.2,'#9d6745');
for(let j=-3;j<=3;j++)box(16+j,7.4,-14,.62,.6,7.8,'#ad7851');
box(16,.2,-13,6.7,.12,5,'#251a19');
const fireTime={value:0};
const fireMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{time:fireTime},vertexShader:`varying vec2 uvF;varying float phase;void main(){uvF=uv;vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
vec3 wp=(modelMatrix*p).xyz;phase=wp.x*.71+wp.z*.39;gl_Position=projectionMatrix*modelViewMatrix*p;}`,fragmentShader:`varying vec2 uvF;varying float phase;uniform float time;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){vec2 p=uvF;float n=noise(vec2(p.x*5.,p.y*6.-time*2.8+phase))*.65+noise(vec2(p.x*11.,p.y*13.-time*4.+phase))*.35;float sway=sin(p.y*8.-time*2.+phase)*.14*p.y;float width=(1.-p.y)*.48;float shape=1.-smoothstep(width*.25,width,abs(p.x-.5+sway)+(n-.5)*.27);float alpha=shape*smoothstep(1.,.12,p.y)*smoothstep(0.,.09,p.y);vec3 c=mix(vec3(1.,.12,.015),vec3(1.,.64,.08),shape);c=mix(c,vec3(1.,.94,.57),pow(shape,4.)*(1.-p.y));gl_FragColor=vec4(c,alpha*.7);}`});
const flameGeo=new T.PlaneGeometry(1,1);let flameMatrices=[];
for(let j=0;j<21;j++){
 let x=13.2+(j%7)*.9+r(-.16,.16),z=-15+Math.floor(j/7)*1.3,h=r(1.25,2.3),width=r(.95,1.45);
 for(let k=0;k<2;k++){obj.position.set(x,.35+h/2,z);obj.rotation.set(0,k*PI/2+r(-.3,.3),0);obj.scale.set(width,h,1);obj.updateMatrix();flameMatrices.push(obj.matrix.clone())}
}
let fireMesh=new T.InstancedMesh(flameGeo,fireMat,flameMatrices.length);flameMatrices.forEach((m,j)=>fireMesh.setMatrixAt(j,m));scene.add(fireMesh);parts[1].push(fireMesh);
let soot=texture(256,(c,S)=>{let g=c.createRadialGradient(128,128,0,128,128,125);g.addColorStop(0,'#241a13aa');g.addColorStop(.4,'#352b2055');g.addColorStop(1,'#30271e00');c.fillStyle=g;c.fillRect(0,0,S,S)});
let smoke=[];for(let i=0;i<8;i++){let o=dyn(new T.PlaneGeometry(2.5,3),new T.MeshBasicMaterial({map:soot,transparent:true,depthWrite:false,opacity:.35,side:T.DoubleSide}),14+r(0,4),3+r(0,3),-15);smoke.push(o)}
let sparkGeom=new T.BufferGeometry(),sparkPos=new Float32Array(55*3);for(let j=0;j<55;j++){sparkPos[j*3]=13+r(0,6);sparkPos[j*3+1]=r(.5,6);sparkPos[j*3+2]=-14+r(0,3)}sparkGeom.setAttribute('position',new T.BufferAttribute(sparkPos,3));let sparks=new T.Points(sparkGeom,new T.PointsMaterial({color:'#ffbc57',size:.065,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending}));scene.add(sparks);parts[1].push(sparks);
for(let x of [14.3,16,17.7])figure(x,.4,-14.1,'#b7a182');
let fourth=figure(15.15,.4,-15.7,'#f6e9c9',true);fourth.visible=false;
let glow=new T.PointLight('#ff7c28',45,15,2);glow.position.set(16,1.9,-12.5);scene.add(glow);
// Charred brickwork and a glowing bed of coals anchor the fire.
for(let j=0;j<80;j++){let x=13+r(0,6),z=-15+r(0,3.6);put(sphere,x,.4,z,r(.08,.23),r(.04,.09),r(.07,.2),pick(['#25201c','#34201a','#672919','#b4471c']))}
label('THE FURNACE',16,6.8,-9.84,8);
// 3. Belshazzar's feast. The words are an English transliteration.
active=2;room(16,9,15,13,6.8);
table(16,10,10,2.7);for(let x=12;x<=20;x+=2){plate(x,9.25);plate(x,10.75);cup(x,9.8);cup(x,10.2)}
for(let x of [11,14,18,21]){box(x,0,12.2,1,.75,.8,blue);box(x,.7,12.6,1,1.1,.17,blue)}
for(let j=-4;j<=4;j++)box(16+j*1.4,4.65,2.86,.22,.22,.07,gold,0,0,PI/4);
for(let x of [10,22])for(let z of [7,11])jar(x,z,.95);
box(16,1.285,10,10.3,.025,.75,'#7d3940');for(let k of [-1,1])box(16,1.315,10+k*.31,10.25,.015,.045,gold);
for(let x of [11,21])box(x,.73,10,.025,.55,.75,'#7d3940');
label('THE FEAST',16,5.9,3.3,9);
let writingStarted=0,writingChars=-1;
let inscription=label('MENE  MENE  TEKEL  UPHARSIN',16,3.7,3.3,9.8,'#ffdd8e');inscription.visible=false;
const message='MENE  MENE  TEKEL  UPHARSIN';
const writingHand=new T.Group(),handMat=new T.MeshStandardMaterial({color:'#d9b68c',emissive:'#b8894d',emissiveIntensity:.55,roughness:.65});
function handPart(x,y,z,sx,sy,sz){let o=new T.Mesh(sphere,handMat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);writingHand.add(o)}
handPart(0,0,0,.13,.18,.065);handPart(-.1,-.1,0,.07,.12,.07);
// Extended index finger, with the other fingers curled toward the palm.
handPart(.075,.22,0,.03,.15,.035);for(let j=0;j<3;j++)handPart(-.02-j*.055,.1,.05,.032,.07,.047);
compactModel(writingHand);writingHand.visible=false;scene.add(writingHand);parts[2].push(writingHand);
for(let k of [-1,1]){hanging(16+k*6.4,3.2,5.2,1.35,'#713637');figure(16+k*5.6,.13,6.5,k===1?'#bca278':'#8d9a9c');}
for(let x=12;x<=20;x+=2){
 for(let j=0;j<6;j++)ell(x+r(-.17,.17),1.47,9.25+r(-.17,.17),.07,.055,.085,pick(['#5c3847','#73516a','#9c8250']));
 for(let j=-1;j<=1;j++)ell(x+j*.13,1.42,10.75,.08,.045,.15,'#b88b50');
}

for(let x of [10,22]){put(cyl,x,1.4,4,.3,2.8,.3,gold);cup(x,4,2.9)}
// 4. A den with an open top and a movable sealing stone.
active=3;const dx=-16,dz=13;
put(cyl,dx,.08,dz,11,.16,11,'#8e795c');
for(let j=0;j<30;j++){
 let a=j*PI*2/30;if(j<=2||j>=28)continue;
 for(let row=0;row<7;row++){let aa=a+(row%2)*PI/30;box(dx+sin(aa)*5,row*.5,dz+cos(aa)*5,1.07,.47,1.1,pick(['#9d8a6e','#b29b7a','#b8a386']),aa)}walls.push([dx+sin(a)*5-.6,dx+sin(a)*5+.6,dz+cos(a)*5-.6,dz+cos(a)*5+.6]);
 box(dx+sin(a)*5,3.5,dz+cos(a)*5,1.27,.25,1.27,cream)
}
function lion(x,z,rot){
 let group=new T.Group(),mat=new T.MeshStandardMaterial({color:'#b99565',roughness:.96,bumpMap:grainBump,bumpScale:.012}),mane=new T.MeshStandardMaterial({color:'#6c4e32',roughness:1}),dark=new T.MeshStandardMaterial({color:'#33271e',roughness:.85});
 const add=(xx,y,zz,w,h,d,m=mat)=>{let o=new T.Mesh(sphere,m);o.position.set(xx,y,zz);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;group.add(o);return o};
 add(-.03,.88,0,.88,.39,.32);add(.48,.91,0,.4,.5,.38);add(-.61,.82,0,.35,.43,.34);
 add(.82,1.19,0,.39,.46,.39,mane);add(1.04,1.34,0,.26,.28,.26);
 for(let j=0;j<22;j++){let a=j*2.399,xx=.78+sin(j*1.7)*.11;let o=add(xx,1.18+sin(a)*.37,cos(a)*.32,.18,r(.18,.3),.13,mane);o.rotation.x=-a}
 add(1.24,1.23,0,.18,.105,.19);add(1.39,1.27,0,.07,.045,.11,dark);add(1.23,1.15,0,.15,.04,.14,new T.MeshStandardMaterial({color:'#e0c89e',roughness:1}));
 for(let k of [-1,1]){
  add(1,1.57,k*.21,.09,.12,.07);add(1.03,1.58,k*.225,.045,.066,.04,mane);
  add(1.21,1.39,k*.19,.04,.023,.024,dark);add(1.23,1.395,k*.2,.012,.012,.01,new T.MeshBasicMaterial({color:'#d8bb73'}));
  add(.52,.54,k*.245,.125,.4,.115);add(.55,.18,k*.25,.11,.19,.1);add(.66,.08,k*.25,.2,.09,.14);
  add(-.61,.55,k*.25,.22,.3,.15);add(-.83,.25,k*.25,.095,.21,.09);add(-.71,.07,k*.25,.2,.085,.13);
  for(let j=-1;j<=1;j++){add(.78,.065,k*.25+j*.07,.065,.045,.04);add(-.58,.055,k*.25+j*.06,.055,.04,.035)}
 }
 let curve=new T.CatmullRomCurve3([new T.Vector3(-.82,.95,0),new T.Vector3(-1.23,.83,.14),new T.Vector3(-1.48,.35,.2),new T.Vector3(-1.36,.22,.28)]);let tail=new T.Mesh(new T.TubeGeometry(curve,16,.035,8,false),mat);tail.castShadow=true;group.add(tail);add(-1.36,.22,.28,.08,.12,.07,mane);
 compactModel(group);group.position.set(x,.2,z);group.rotation.y=rot;scene.add(group);parts[3].push(group);ao(x,z,3.2,2,.3);return group
}
let lions=[lion(-18,12,.45),lion(-14,13,-.8),lion(-17,15,2.1)];
figure(-15,.2,10,'#ddd0ac');
let stone=dyn(new T.CylinderGeometry(1.35,1.35,.55,40),new T.MeshStandardMaterial({color:'#93856f',map:stoneTex,bumpMap:stoneBump,bumpScale:.12,roughness:1}),-16,1.37,18);stone.rotation.x=PI/2;
for(let k of [-1,1]){
 wall(-16+k*2.3,0,18,.7,3.8,1.2,'#ad9575');box(-16+k*2.3,3.8,18,.9,.25,1.4,cream);
 for(let j=0;j<5;j++)ell(-16+k*(4.2+r(0,1.5)),r(.15,.4),12+j*1.2,r(.2,.5),r(.15,.35),r(.2,.45),pick(['#b09b7e','#8f7b63','#c5ac86']));
}
for(let j=0;j<60;j++){let a=r(0,PI*2),d=r(1,4.3);ell(-16+sin(a)*d,.19,13+cos(a)*d,r(.02,.09),.02,r(.03,.12),'#aa9273')}
let seal=dyn(new T.SphereGeometry(.16,16,10),new T.MeshStandardMaterial({color:'#a95437',roughness:.9}),-16,1.37,18.3);seal.scale.set(1,1,.3);
label('THE LIONS’ DEN',-16,4.7,8.2,8);
// 5. Daniel's prayer chamber, represented with the roof removed.
active=4;room(0,-29,11,10,5.7);
// West-facing opening. Jerusalem lies generally west of Babylon.
// The long side wall is replaced by low courses and two piers to expose the room.
box(-4.9,.1,-29,.2,2.2,3.4,blue);
for(let z of [-30.8,-27.2])box(-4.75,2.3,z,.3,2.4,.3,gold);
box(-4.75,4.6,-29,.3,.2,3.9,gold);
box(-2,.13,-28,3.2,.04,2.5,'#7d3940');for(let z of [-29.1,-26.9])box(-2,.18,z,3.15,.02,.08,gold);
table(2,-29,3,1.6);
let paperTexture=texture(512,(c,S)=>{c.fillStyle='#dfc99a';c.fillRect(0,0,S,S);for(let i=0;i<4000;i++){c.fillStyle='#805c3020';c.fillRect(rand()*S,rand()*S,2,1)}c.fillStyle='#65472f';c.font='28px Georgia';c.fillText('JEREMIAH',45,95);c.font='24px Georgia';c.fillText('Seventy years',45,145);for(let y=190;y<450;y+=32){c.fillStyle='#8f7450';c.fillRect(45,y,380-r(0,70),3)}});
let paper=dyn(new T.PlaneGeometry(2.2,1.25),new T.MeshStandardMaterial({map:paperTexture,side:T.DoubleSide,roughness:1}),2,1.32,-29);paper.rotation.x=-PI/2;
let rollers=[];for(let x of [.9,3.1]){let o=dyn(new T.CylinderGeometry(.12,.12,1.5,24),new T.MeshStandardMaterial({color:'#6c4e33',roughness:.7}),x,1.43,-29);o.rotation.x=PI/2;rollers.push(o)}
let unroll=.1;paper.scale.x=unroll;paper.position.x=.9+1.1*unroll;paperTexture.repeat.x=unroll;rollers[1].position.x=.9+2.2*unroll;

jar(4,-32,.8);jar(3,-32,.5);cup(3,-29.35);

for(let k of [-1,1])for(let j=0;j<28;j++){let x=-3.5+j*.112;box(x,.175,-28+k*1.28,.025,.012,.16,'#b4a083')}
for(let j=0;j<9;j++)box(-3.3+j*.32,.185,-28, .12,.01,.12,'#caa56b',0,0,PI/4);
for(let j=0;j<5;j++)box(-4.72,2.3,-30.4+j*.7,.1,2.1,.08,wood);
for(let j=0;j<4;j++)box(-4.7,2.5+j*.57,-29,.11,.07,3.3,wood);
hanging(4.6,-32.9,4.2,.8,'#b7a17b');
label('PRAYER & PROMISE',0,5,-33.1,9);
let scroll=label('70 YEARS  →  PRAYER  →  70 WEEKS',0,3.35,-33.1,10);scroll.visible=false;
for(let [id,x,z] of [[0,-21,-15],[2,22,4],[4,3.9,-31.5]]){
 active=id;put(pot,x,1.55,z,.28,.18,.28,'#b48b4a');put(cyl,x,.75,z,.22,1.5,.22,gold);
 let f=dyn(new T.PlaneGeometry(.28,.56),fireMat,x,1.9,z);f.castShadow=false;
 let lamp=new T.PointLight('#ffb764',id===4?9:18,12,2);lamp.position.set(x,2,z);scene.add(lamp)
}
active=-1;
// Build one batch for each material, geometry and narrative station.
for(let {g,m,a,station} of batches.values()){
 let b=new T.InstancedMesh(g,m,a.length);a.forEach(([matrix,c],i)=>{b.setMatrixAt(i,matrix);b.setColorAt(i,c)});b.castShadow=b.receiveShadow=m!==shade;scene.add(b);mesh.push(b);if(station>=0)parts[station].push(b)
}
function exhibit(i){let group=new T.Group();for(let source of parts[i]){let copy=source.clone();copy.visible=true;group.add(copy)}let bounds=new T.Box3().setFromObject(group),size=bounds.getSize(new T.Vector3()).length();group.position.copy(bounds.getCenter(new T.Vector3())).negate();let pivot=new T.Group();pivot.add(group);pivot.scale.setScalar(4/Math.max(size,.01));return pivot}
return {walls,mesh,exhibit,impress(){},setFlow(){},toggle(i){states[i]=!states[i];if(i===0)food.forEach((o,j)=>{o.visible=!states[0];pulse[j].visible=states[0]});if(i===1)fourth.visible=states[1];if(i===2){inscription.visible=states[2];writingHand.visible=states[2];writingStarted=fireTime.value;writingChars=-1;inscription.userData.paint('')}if(i===4)scroll.visible=states[4];return states[i]},tick(t){fireTime.value=t;
if(states[2]){let progress=Math.min(1,(t-writingStarted)/4.2),count=Math.floor(progress*message.length);if(count!==writingChars){inscription.userData.paint(message.slice(0,count));writingChars=count}writingHand.visible=progress<1;writingHand.position.set(11.65+progress*8.7,3.42+sin(progress*70)*.06,3.46)}
unroll+=((states[4]?1:.1)-unroll)*.07;paper.scale.x=unroll;paper.position.x=.9+1.1*unroll;paperTexture.repeat.x=unroll;rollers[1].position.x=.9+2.2*unroll;
lions.forEach((o,j)=>o.scale.y=1+.006*sin(t*1.2+j));smoke.forEach((o,j)=>{o.position.y=2.2+(t*.38+j*.61)%4.8;o.material.opacity=.13*sin((o.position.y-2.2)/4.8*PI)});for(let j=0;j<55;j++)sparkPos[j*3+1]=.6+(t*(.55+j%4*.1)+j*.2)%5.3;sparkGeom.attributes.position.needsUpdate=true;glow.intensity=43+sin(t*4)*3;let moving=Math.abs((states[3]?-12.5:-16)-stone.position.x)>.025;stone.position.x+=( (states[3]?-12.5:-16)-stone.position.x)*.06;seal.position.x=stone.position.x;return moving;}};
}
