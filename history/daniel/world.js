import * as T from './three.js';
export function district(scene){
let seed=4670;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),r=(a,b)=>a+(b-a)*rand(),pick=a=>a[Math.floor(rand()*a.length)],{sin,cos,PI}=Math;
const G=new T.BoxGeometry(),cyl=new T.CylinderGeometry(.45,.55,1,9),pot=new T.LatheGeometry([[0,0],[.26,.02],[.47,.31],[.5,.6],[.39,.78],[.21,.9],[.24,.98],[.23,1],[.17,.99],[.14,.8],[0,.68]].map(p=>new T.Vector2(...p)),12),batches=new Map(),obj=new T.Object3D(),walls=[],mesh=[],water=[];
let earth=['#cf9c6b','#d8af7b','#d7a770','#e1ba87','#c79763','#e2b487'],wood='#775134';
const plain=new T.MeshLambertMaterial({side:T.DoubleSide});
function texture(size,draw){let c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;return t}
let bricks=texture(512,(c,S)=>{
c.fillStyle='#f3efe8';c.fillRect(0,0,S,S);
for(let y=0;y<32;y++)for(let x=-1;x<16;x++){
c.fillStyle='rgba(80,50,25,'+r(.03,.16)+')';c.fillRect(32*x+y%2*16,y*16,32,16);c.fillStyle='rgba(255,251,235,'+r(.47,.95)+')';c.fillRect(32*x+y%2*16,y*16,31,15)}
for(let i=0;i<52000;i++){c.fillStyle='rgba(69,39,13,'+r(.03,.21)+')';c.fillRect(rand()*S,rand()*S,r(.5,3),r(.5,2))}});
const brick=new T.MeshLambertMaterial({map:bricks});brick.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
vMapUv=vec2(abs(normal.z)>.5?wp.x:wp.z,abs(normal.y)>.5?wp.x:wp.y)/5.;`)};
let shade=new T.MeshBasicMaterial({map:texture(128,(c,S)=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#401909aa');g.addColorStop(.55,'#48231366');g.addColorStop(1,'#46201000');c.fillStyle=g;c.fillRect(0,0,S,S)}),transparent:true,depthWrite:false}),plane=new T.PlaneGeometry();
function put(g,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,m=plain){
let key=g.uuid+m.uuid+active;if(!batches.has(key))batches.set(key,{g,m,a:[],station:active});
obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();batches.get(key).a.push([obj.matrix.clone(),new T.Color(color)])}
function box(x,y,z,w,h,d,color,ry=0,rx=0,rz=0,m=plain){put(G,x,y+h/2,z,w,h,d,color,rx,ry,rz,m)}
function wall(x,y,z,w,h,d,col){box(x,y,z,w,h,d,col,0,0,0,brick);if(y<1.7&&z>-32)walls.push([x-w/2,x+w/2,z-d/2,z+d/2])}
function ao(x,z,w,d,y=.025){put(plane,x,y,z,w,d,1,0xffffff,-PI/2,0,0,shade)}
function jar(x,z,s,y=0){put(pot,x,y,z,s*.77,s,s*.77,pick(['#b35631','#b97545','#d38a50','#944228']));put(cyl,x,y+s*.94,z,s*.4,.015,s*.4,'#392119');ao(x,z,s*1.9,s*1.6,y+.03)}
function ground(x,z,w,d,h,col){box(x,-2,z,w,2+h,d,col)}
let sand=texture(512,(c,S)=>{c.fillStyle='#dfb783';c.fillRect(0,0,S,S);for(let j=0;j<11000;j++){c.fillStyle=rand()<.65?'#a56c3630':'#fff0bc30';c.fillRect(rand()*S,rand()*S,r(1,9),r(1,5))}});
sand.repeat.set(17,17);let soil=new T.MeshLambertMaterial({map:sand});
function land(x,z,w,d){put(G,x,-1,z,w,2,d,0xffffff,0,0,0,soil)}
// A narrative courtyard, not a surveyed plan of ancient Babylon.

const blue='#204b81', gold='#d9ab59', cream='#e7c28d';
let active=-1,parts=Array.from({length:5},()=>[]),dynamic=Array.from({length:5},()=>[]),states=[false,false,false,false,false];
land(0,0,220,220);
const sphere=new T.SphereGeometry(1,14,10);
function ell(x,y,z,w,h,d,col){put(sphere,x,y,z,w,h,d,col)}
function label(text,x,y,z,w=5,col='#fff0c6'){
 let c=document.createElement('canvas');c.width=1024;c.height=256;let g=c.getContext('2d');g.fillStyle=col;g.font='600 72px Georgia';g.textAlign='center';g.textBaseline='middle';g.fillText(text,512,128,990);
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;let m=new T.Mesh(new T.PlaneGeometry(w,w/4),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));m.position.set(x,y,z);scene.add(m);if(active>=0)parts[active].push(m);return m;
}
function dyn(g,mat,x,y,z){let o=new T.Mesh(g,mat);o.position.set(x,y,z);scene.add(o);if(active>=0){parts[active].push(o);dynamic[active].push(o)}return o}
function pillar(x,z,h=6){put(cyl,x,h/2,z,.65,h,.65,cream);box(x,0,z,1,.28,1,gold);box(x,h-.2,z,.9,.3,.9,gold)}
function room(x,z,w,d,h=5){
 wall(x,0,z-d/2,w,h,.55,cream);for(let k of [-1,1]){if(active===4&&k===-1){wall(x+k*w/2,0,z,.55,2.2,d,cream);for(let q of [-1,1])wall(x+k*w/2,2.2,z+q*3.5,.55,h-2.2,3,cream);wall(x+k*w/2,4.7,z,.55,h-4.7,4,cream)}else wall(x+k*w/2,0,z,.55,h,d,cream)}
 for(let y of [.3,h-.55])box(x,y,z-d/2+.3,w,.18,.08,blue);
 box(x,.01,z,w,.08,d,'#c6a77c');
 for(let i=0;i<6;i++)box(x+(i-2.5)*w/6,h,z-d/2,w/9,.55,.65,cream);
 for(let k of [-1,1])pillar(x+k*(w/2-1),z+d/2,4.7);
}
function table(x,z,w=5,d=2,col=wood){box(x,1.05,z,w,.22,d,col);for(let i of [-1,1])for(let j of [-1,1])box(x+i*(w/2-.3),0,z+j*(d/2-.25),.22,1.08,.22,wood);walls.push([x-w/2,x+w/2,z-d/2,z+d/2]);}
function cup(x,z,y=1.32){put(cyl,x,y+.22,z,.34,.25,.34,gold);put(cyl,x,y+.045,z,.12,.2,.12,gold);put(cyl,x,y-.04,z,.29,.06,.29,gold)}
function plate(x,z,y=1.3){put(cyl,x,y,z,.8,.07,.8,'#efe0b7')}
function figure(x,y,z,col='#e2d0a6'){
 put(new T.ConeGeometry(.35,1.3,12),x,y+.65,z,1,1,1,col);ell(x,y+1.5,z,.21,.26,.21,'#ad7950');
 box(x-.33,y+.7,z,.15,.64,.15,col,0,0,-.16);box(x+.33,y+.7,z,.15,.64,.15,col,0,0,.16)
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
// Slender palms mark the edges rather than hiding the story objects.
for(let [x,z] of [[-29,-28],[-28,-1],[-28,24],[29,-27],[28,1],[29,24],[1,24]]){
 for(let j=0;j<11;j++)put(cyl,x,j*.5+.25,z,.42,.53,.42,wood);
 for(let j=0;j<12;j++){let a=j*PI/6;for(let k=0;k<7;k++){let d=k*.42;box(x+sin(a)*d,5.5+sin(k/7*PI)*.5-k*.15,z+cos(a)*d,.36,.07,.65,pick(['#577547','#788744','#425d39']),a)}}
}
// 1. Royal service and the ten-day test.
active=0;room(-16,-13,15,12,6.2);
for(let j=0;j<3;j++)box(-16,.08+j*.24,-16,5-j*.65,.24,3.7-j*.35,cream);
box(-16,.8,-16,2.3,.36,1.8,blue);box(-16,1.1,-16.8,2.3,2.5,.3,blue);
for(let k of [-1,1]){box(-16+k*1.1,1,-16, .2,1.3,1.8,gold);ell(-16+k*1.1,2.38,-15.2,.23,.23,.23,gold)}
box(-16,3.6,-16.8,2.45,.17,.4,gold);
table(-16,-10,8,2.1);for(let x of [-19,-17,-15,-13]){plate(x,-10);cup(x,-10.65)}
let food=[],pulse=[];
for(let x of [-19,-17,-15,-13]){
 let m=dyn(new T.SphereGeometry(.3,10,8),new T.MeshLambertMaterial({color:'#874329'}),x,1.48,-10);m.scale.set(1,.55,.7);food.push(m);
 let beans=new T.Group();beans.visible=false;parts[0].push(beans);scene.add(beans);pulse.push(beans);
 for(let j=0;j<15;j++){let bean=new T.Mesh(new T.SphereGeometry(.07,8,6),new T.MeshLambertMaterial({color:j%2?'#82944d':'#a4a15a'}));bean.scale.set(1,.65,1.4);bean.position.set(x+r(-.25,.25),1.38+r(0,.06),-10+r(-.25,.25));beans.add(bean)}
}
for(let j=-3;j<=3;j++)box(-16+j*1.4,4.25,-18.68,.35,.35,.06,gold,0,0,PI/4);
for(let x of [-22,-10]){jar(x,-16,1.1);jar(x+.7,-15.5,.72)}
for(let j=0;j<7;j++)box(-16,.11,-16+j*.9,2.6,.025,.85,j%2?blue:'#c5a66d');
label('ROYAL COURT',-16,5.3,-18.65,9);
// 2. The furnace, represented as a cutaway narrative setting.
active=1;
box(16,0,-14,12,.2,10,'#776049');
for(let k of [-1,1])wall(16+k*4,0,-14,1.3,7.2,7,'#9d6745');
wall(16,0,-17.5,9.3,7.2,1.1,'#9d6745');wall(16,6.2,-10.5,9.3,1.2,1.2,'#9d6745');
for(let j=-3;j<=3;j++)box(16+j,7.4,-14,.62,.6,7.8,'#ad7851');
box(16,.2,-13,6.7,.12,5,'#251a19');
const flameMat=new T.MeshBasicMaterial({color:'#ff9f37',transparent:true,opacity:.65,depthWrite:false});let flames=[];
for(let j=0;j<19;j++){let o=dyn(new T.ConeGeometry(.27,r(.8,1.9),7),flameMat,13+r(0,6),.8,-14.8+r(0,3));flames.push(o)}
for(let x of [14.3,16,17.7])figure(x,.4,-14.1,'#e6c395');
let fourth=new T.Group();scene.add(fourth);parts[1].push(fourth);fourth.position.set(15.15,.4,-15.7);
let robe=new T.Mesh(new T.ConeGeometry(.34,1.3,12),new T.MeshBasicMaterial({color:'#fff2ca'}));robe.position.y=.65;fourth.add(robe);let face=new T.Mesh(new T.SphereGeometry(.22,12,10),robe.material);face.position.y=1.5;fourth.add(face);fourth.visible=false;
let glow=new T.PointLight('#ff7930',13,16,2);glow.position.set(16,2,-12);scene.add(glow);
label('THE FURNACE',16,6.8,-9.84,8);
// 3. Belshazzar's feast. The words are an English transliteration.
active=2;room(16,9,15,13,6.8);
table(16,10,10,2.7);for(let x=12;x<=20;x+=2){plate(x,9.25);plate(x,10.75);cup(x,9.8);cup(x,10.2)}
for(let x of [11,14,18,21]){box(x,0,12.2,1,.75,.8,blue);box(x,.7,12.6,1,1.1,.17,blue)}
for(let j=-4;j<=4;j++)box(16+j*1.4,4.65,2.86,.22,.22,.07,gold,0,0,PI/4);
for(let x of [10,22])for(let z of [7,11])jar(x,z,.95);
label('THE FEAST',16,5.9,2.84,9);
let inscription=label('MENE  MENE  TEKEL  UPHARSIN',16,3.7,2.85,9.8,'#ffdd8e');inscription.visible=false;
for(let x of [10,22]){put(cyl,x,1.4,4,.3,2.8,.3,gold);cup(x,4,2.9)}
// 4. A den with an open top and a movable sealing stone.
active=3;const dx=-16,dz=13;
put(cyl,dx,.08,dz,11,.16,11,'#8e795c');
for(let j=0;j<30;j++){
 let a=j*PI*2/30;if(j<=2||j>=28)continue;
 wall(dx+sin(a)*5,0,dz+cos(a)*5,1.15,3.5,1.15,'#b19a76');
 box(dx+sin(a)*5,3.5,dz+cos(a)*5,1.27,.25,1.27,cream)
}
function lion(x,z,rot){
 let group=new T.Group(),mat=new T.MeshLambertMaterial({color:'#ba8c4f'}),mane=new T.MeshLambertMaterial({color:'#79512e'});
 const add=(xx,y,zz,w,h,d,m=mat)=>{let o=new T.Mesh(sphere,m);o.position.set(xx,y,zz);o.scale.set(w,h,d);group.add(o)};
 add(0,.7,0,.95,.45,.42);add(.77,.98,0,.44,.54,.46,mane);add(.98,1.05,0,.34,.32,.32);add(1.22,.96,0,.23,.14,.23);
 for(let k of [-1,1]){add(.92,1.34,k*.23,.12,.16,.1);add(1.17,1.14,k*.22,.035,.04,.035,new T.MeshBasicMaterial({color:'#221c18'}));for(let j of [-1,1]){add(j*.62,.36,k*.27,.16,.36,.14);add(j*.62+.11,.08,k*.27,.24,.1,.16)}}
 let curve=new T.CatmullRomCurve3([new T.Vector3(-.8,.8,0),new T.Vector3(-1.3,.9,.12),new T.Vector3(-1.5,.4,.23)]);group.add(new T.Mesh(new T.TubeGeometry(curve,10,.05,6,false),mat));add(-1.5,.4,.23,.12,.15,.1,mane);
 group.position.set(x,.2,z);group.rotation.y=rot;scene.add(group);parts[3].push(group);return group
}
let lions=[lion(-18,12,.45),lion(-14,13,-.8),lion(-17,15,2.1)];
figure(-15,.2,10,'#ddd0ac');
let stone=dyn(new T.CylinderGeometry(1.35,1.35,.55,18),new T.MeshLambertMaterial({color:'#93856f'}),-16,1.37,18);stone.rotation.x=PI/2;
label('THE LIONS’ DEN',-16,4.7,8.2,8);
// 5. Daniel's prayer chamber, represented with the roof removed.
active=4;room(0,-29,11,10,5.7);
// West-facing opening. Jerusalem lies generally west of Babylon.
// The long side wall is replaced by low courses and two piers to expose the room.
box(-4.9,.1,-29,.2,2.2,3.4,blue);
for(let z of [-30.8,-27.2])box(-4.75,2.3,z,.3,2.4,.3,gold);
box(-4.75,4.6,-29,.3,.2,3.9,gold);
box(-2,.13,-28,3.2,.04,2.5,'#7d3940');for(let z of [-29.1,-26.9])box(-2,.18,z,3.15,.02,.08,gold);
table(2,-29,3,1.6);box(2,1.28,-29,2.2,.04,1.25,'#e8d7b0');
for(let x of [.8,3.2])put(cyl,x,1.4,-29,.22,1.55,.22,wood,PI/2);
jar(4,-32,.8);jar(3,-32,.5);cup(3,-29.35);
for(let j=0;j<8;j++)box(1.4+j*.16,1.335,-29,.01,.005,.8,'#9c845d');
label('PRAYER & PROMISE',0,5,-33.65,9);
let scroll=label('70 YEARS  →  PRAYER  →  70 WEEKS',0,3.35,-33.64,10);scroll.visible=false;
active=-1;
// Build one batch for each material, geometry and narrative station.
for(let {g,m,a,station} of batches.values()){
 let b=new T.InstancedMesh(g,m,a.length);a.forEach(([matrix,c],i)=>{b.setMatrixAt(i,matrix);b.setColorAt(i,c)});b.castShadow=b.receiveShadow=m!==shade;scene.add(b);mesh.push(b);if(station>=0)parts[station].push(b)
}
function exhibit(i){let group=new T.Group();for(let source of parts[i]){let copy=source.clone();copy.visible=true;group.add(copy)}let bounds=new T.Box3().setFromObject(group),size=bounds.getSize(new T.Vector3()).length();group.position.copy(bounds.getCenter(new T.Vector3())).negate();let pivot=new T.Group();pivot.add(group);pivot.scale.setScalar(4/Math.max(size,.01));return pivot}
return {walls,mesh,exhibit,impress(){},setFlow(){},toggle(i){states[i]=!states[i];if(i===0)food.forEach((o,j)=>{o.visible=!states[0];pulse[j].visible=states[0]});if(i===1)fourth.visible=states[1];if(i===2)inscription.visible=states[2];if(i===4)scroll.visible=states[4];return states[i]},tick(t){flames.forEach((o,j)=>{o.scale.y=.8+.25*sin(t*3+j);o.rotation.y=t*.5+j});glow.intensity=12+sin(t*4);stone.position.x+=( (states[3]?-12.5:-16)-stone.position.x)*.06;}};
}
