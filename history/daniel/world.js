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
let key=g.uuid+m.uuid;if(!batches.has(key))batches.set(key,{g,m,a:[]});
obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();batches.get(key).a.push([obj.matrix.clone(),new T.Color(color)])}
function box(x,y,z,w,h,d,color,ry=0,rx=0,rz=0,m=plain){put(G,x,y+h/2,z,w,h,d,color,rx,ry,rz,m)}
function wall(x,y,z,w,h,d,col){box(x,y,z,w,h,d,col,0,0,0,brick);if(y<1.7&&z>-32)walls.push([x-w/2,x+w/2,z-d/2,z+d/2])}
function ao(x,z,w,d,y=.025){put(plane,x,y,z,w,d,1,0xffffff,-PI/2,0,0,shade)}
function jar(x,z,s,y=0){put(pot,x,y,z,s*.77,s,s*.77,pick(['#b35631','#b97545','#d38a50','#944228']));put(cyl,x,y+s*.94,z,s*.4,.015,s*.4,'#392119');ao(x,z,s*1.9,s*1.6,y+.03)}
function ground(x,z,w,d,h,col){box(x,-2,z,w,2+h,d,col)}
let sand=texture(512,(c,S)=>{c.fillStyle='#dfb783';c.fillRect(0,0,S,S);for(let j=0;j<11000;j++){c.fillStyle=rand()<.65?'#a56c3630':'#fff0bc30';c.fillRect(rand()*S,rand()*S,r(1,9),r(1,5))}});
sand.repeat.set(17,17);let soil=new T.MeshLambertMaterial({map:sand});
function land(x,z,w,d){put(G,x,-1,z,w,2,d,0xffffff,0,0,0,soil)}
land(49,-47.7,124,108);land(49,60.85,124,106.3);land(59.5,7,103,1.4);land(-78,0,107,200);land(0,-110,290,60);
let stream=new T.MeshPhongMaterial({color:0x318f96,shininess:95,specular:0xffeacd});
const clock={value:0};stream.onBeforeCompile=s=>{s.uniforms.clock=clock;s.vertexShader='varying vec3 pos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npos=(modelMatrix*vec4(position,1.)).xyz;');s.fragmentShader='varying vec3 pos;uniform float clock;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float f=sin(pos.z*13.+sin(pos.x*4.+clock)+clock*1.7)+.5*sin(pos.z*32.-pos.x*6.-clock*2.)+.24*sin(55.*pos.z+cos(pos.x*10.+clock*3.));
normal=normalize(normal+vec3(f*.045,f*.095,0.));
float edge=smoothstep(3.,5.75,abs(pos.x+18.75));
diffuseColor.rgb+=vec3(.025,.087,.102)*f*.48+vec3(.07,.2,.11)*edge;
`)};
function pool(x,z,w,d){let o=new T.Mesh(new T.PlaneGeometry(w,d),stream);o.position.set(x,-.32,z);o.rotation.x=-PI/2;o.receiveShadow=true;scene.add(o);return o}
pool(-18.75,0,11.5,160);pool(-10.5,7,5,1.4);let channel=pool(0,7,16,1.4);ground(0,7,16,1.4,-.73,'#855634');
for(let z=-78;z<65;z+=.55){for(let x of [-24.5,-13]){if(x===-13&&z>5.9&&z<8.1)continue;box(x,-1,z,r(.2,1.2),r(.8,1.18),.84,pick(earth),r(-.3,.3))}}
for(let i=0;i<2200;i++){let x=r(-13,26),z=r(-13,28);if(Math.abs(z-7)>.82)box(x,0,z,r(.028,.17),r(.01,.045),r(.04,.15),pick(earth),rand()*PI)}
// Date palms with arched, split fronds
const leaf=new T.BufferGeometry(),v=[];
for(let j=0;j<12;j++){let a=j/12,b=a+.077;for(let side of [-1,1]){
let p=t=>[t,Math.sin(t*2.6)*.34-t*t*.22,0],q=t=>[t+.06,p(t)[1]-.046,side*(.015+Math.sin(t*PI)*.108)];
v.push(...p(a),...q(a),...p(b),...p(b),...q(a),...q(b))}}
leaf.setAttribute('position',new T.Float32BufferAttribute(v,3));leaf.computeVertexNormals();
function palm(x,z,h){ao(x,z,4,4);let lean=r(-.08,.08);for(let i=0;i<12;i++)put(cyl,x+lean*i*h/12,h*(i+.5)/12,z,h*.068,h/11,h*.068,pick(['#795332','#855835','#95603b']),0,0,-lean);
for(let i=0;i<17;i++){let s=r(.37,.58)*h;put(leaf,x+lean*h,h,z,s,s,s,i<9?pick(['#516329','#405527','#718033']):pick(['#7e902f','#94a43a','#8d932b']),0,i*2.4,r(-.54,.07)+i*.055)}
for(let i=0;i<4;i++)put(cyl,x+lean*h+sin(i*1.6)*.24,h-.25,z+cos(i*1.6)*.24,.2,.46,.2,'#b97223')}
for(let i=0;i<74;i++){let z=r(-59,42),x=i<38?r(-36,-25):r(-12,-10);if(x>-15&&z>-5&&z<17)continue;palm(x,z,r(3.7,8))}
for(let [x,z,h] of [[-12,3,6],[-8,15,4],[-5,14,6],[1,12,5],[6,-4,7],[16,5,6],[14,14,6],[5,18,7],[-2,-8,5],[-8,-5,4],[19,-9,6],[-11,18,8],[3,23,7]])palm(x,z,h);
for(let i=0;i<300;i++){let z=r(-40,36),x=rand()>.5?-24:-13.3;if(x>-16&&z>5&&z<14)continue;for(let j=0;j<7;j++)box(x+rand()*.4,-.39,z+r(-.3,.3),.047,r(.46,1.3),.07,pick(['#889142','#a4a44d','#596633']),r(0,6),r(-.32,.32),r(-.38,.38))}
function house(x,z,w,d,h,detail=true){
let col=pick(earth);ao(x,z,w*1.8,d*1.8);let f=z+d/2;
if(detail){
wall(x,0,z-d/2,w,h,.35,col);for(let k of [-1,1]){wall(x+k*(w-.34)/2,0,z,.34,h,d,col);wall(x+k*(w+1.2)/4,0,f,(w-1.2)/2,h,.35,col)}
wall(x,2.1,f,1.22,h-2.1,.35,col);wall(x,h,z,w+.14,.2,d+.16,col);
box(x,2.03,f+.16,1.59,.14,.18,wood);
for(let j=0;j<4;j++)jar(x+(j-1.5)*.76,z-d*.29,r(.46,.89));
for(let j=0;j<3;j++)jar(x+w*.32+(j-1)*.57,f+r(.5,.76),r(.47,.73));
for(let i=0;i<8;i++)box(x-w*.45+i*w*.128,h-.21,f,.12,.14,.9,wood);
for(let k of [-1,1]){box(x+k*w*.31,1.61,f+.18,.57,.53,.04,'#432919');for(let j=-1;j<=1;j++)box(x+k*w*.31+j*.14,1.61,f+.21,.035,.53,.05,wood)}
}else{wall(x,0,z,w,h,d,col);box(x,.02,f+.012,1,1.87,.045,'#4d3528')}
for(let k of [-1,1]){box(x,h,f+(k-1)*d/2,w,.44,.25,col);box(x+k*(w/2-.12),h,z,.25,.44,d,col)}
if(rand()>.52)box(x+w*.16,h,z-d*.12,w*.53,h*.52,d*.61,pick(earth))
}
for(let j=0;j<10;j++)for(let i=0;i<15;i++){let x=-9+i*7.4+r(-.7,.7),z=23-j*8+r(-.7,.7);if((x<21&&z>-34&&z<21)||(x<6&&z>=21))continue;house(x,z,r(4,6.4),r(4,6.3),r(2.8,5.7),false)}
for(let i=0;i<65;i++)house(r(-65,-34),r(-62,18),r(3,6),r(3,6),r(3,7),false);
house(10,-.8,6,6,3.55);house(17,-1,5,6,4.3);house(17,11.6,5,5,3.55);house(11,18,5.6,4,3.4);house(-5,20,5,5,3.4);

{
const blue='#134197',gold='#ffc458',ivory='#fff0b9',sky='#2380bf';
for(let k of [-1,1]){
 let x=4+k*6;
 wall(x,0,-21,6,13,6,blue);
 wall(4+k*12.75,0,-22,7.5,7,3,sky);
 for(let j=-2;j<=2;j++){
 box(x+j*1.2,13,-21,.81,1.04,6,blue);
 box(x+j*1.2,14,-21,.86,.14,6,gold);
 for(let y of [1,11.5])for(let m=0;m<4;m++)box(x+j*1.16,y,-17.9,.56,.13,.13,m%2?ivory:gold,0,0,m*PI/4);
 }
 for(let y of [.4,1.6,10.9,12.2,12.8])box(x,y,-21,6.09,.17,6.22,gold);
 for(let y of [3,6,9]){
 let c=y===6?gold:ivory;
 box(x,y,-17.93,2.5,.86,.26,c);
 box(x-k*1.35,y+.4,-17.93,.84,.78,.26,c);
 box(x-k*1.72,y+.49,-17.93,.53,.34,.26,c);
 box(x-k*1.17,y+1.07,-17.93,.14,.52,.26,gold,0,0,-k*.65);
 for(let v of [-1,1])for(let q of [-1,1])box(x+v*.94+q*.23,y-.88,-17.93,.19,1.1,.23,c,0,0,q*.25);
 box(x+k*1.51,y-.26,-17.93,.13,1.22,.2,c,0,0,k*.48)
 }
 wall(4+k*4.8,0,-13,1,2.5,10,blue);
 for(let y of [.3,2.38])box(4+k*4.8,y,-13,1.1,.16,10.1,gold)
}
for(let j=0;j<60;j++){
 let dx=(j-29.5)/10,y=5+Math.sqrt(9-dx*dx);
 box(4+dx,y,-21,.103,10.6-y,5,blue);
 let t=j*PI/59;box(4+3.2*cos(t),4.87+3.2*sin(t),-18.45,.4,.26,.2,j%3?gold:ivory,0,0,t)
}
for(let k of [-1,1])box(4+k*3.18,0,-17.9,.34,5.2,.22,gold);
for(let j=-2;j<=2;j++)box(4+j*1.2,10.6,-21,.8,.88,5,blue);
for(let y of [9,10.35])box(4,y,-18.48,6,.18,.18,gold);
for(let j=0;j<22;j++)for(let i=-3;i<=3;i++)box(4+i*1.19,0,-28+j,1.17,.09,.98,pick(earth));
}

// Fields, furrows and distribution gate
const crops=new T.Group();scene.add(crops);
for(let i=0;i<3;i++){
let x=-8+i*3.1;ground(x,.8,2.95,9,.075,'#96643a');
for(let j=0;j<7;j++){box(x-1.26+j*.42,.084,.8,.25,.11,8.86,'#694b27')}
}
const blades=new T.InstancedMesh(G,plain,3600);
for(let i=0;i<3600;i++){obj.position.set(-9.3+Math.floor(rand()*21)*.44+r(-.09,.09),.35,r(-3.6,5.1));obj.scale.set(.064,r(.37,.82),.082);obj.rotation.set(r(-.27,.27),r(0,6),r(-.3,.3));obj.updateMatrix();blades.setMatrixAt(i,obj.matrix);blades.setColorAt(i,new T.Color(pick(['#b6aa39','#d7b53d','#9e9a28','#98a037','#77832d'])))}
blades.receiveShadow=true;crops.add(blades)
for(let z of [6.15,7.85]){box(-8,0,z,.26,2,.27,wood);box(-4,.02,z,7,.19,.15,wood)}
box(-8,1.88,7,.3,.17,2.3,wood)
let gate=new T.Mesh(new T.BoxGeometry(.22,1.36,1.54),new T.MeshLambertMaterial({color:'#905632'}));gate.position.set(-8,0,7);gate.castShadow=true;scene.add(gate);
for(let x of [-5,4]){for(let j=-4;j<=4;j++)box(x+j*.245,.07,7,.235,.12,2.51,pick(['#92643b','#ac7746','#82502a']));for(let k of [-1,1])for(let m of [-1,1])box(x+k*1.13,-.42,7+m,.11,1.15,.11,wood)}
// reed skiffs and landing
for(let j=0;j<20;j++)box(-14.3,.02,9+j*.21,3.64,.11,.202,pick(['#875634','#b08156','#9b6840']))
for(let x of [-15.9,-13.2])for(let z of [9,11,13])put(cyl,x,0,z,.18,1.46,.18,wood)
for(let [x,z] of [[-17,11],[-21,-4],[-18,25],[-17,-21]]){for(let j=-24;j<=24;j++){let t=j/24,angle=-Math.atan(.95*t**3);box(x,-.41+.69*t**4,z+j*.105,1.34-1.2*t*t,.32,.156,'#ac763d',0,angle);for(let k of [-1,1])box(x+k*(.62-.58*t*t),-.12+.69*t**4,z+j*.105,.12,.26,.147,'#dda959',0,angle)}
for(let j=-1;j<=1;j++)jar(x,z+j*.65,.55,-.06)}
// Shaded workbench and market stalls
function tent(x,z,color){
for(let k of [-1,1])for(let m of [-1,1])box(x+2.08*k,0,z+m*1.65,.105,2.91,.105,wood)
for(let i=-8;i<=8;i++)box(x+i*.27,2.62+.34*(i/8)**2,z,.28,.063,3.69,i%4===0?'#f4d294':color,0,0,i*.035)
box(x,.64,z,3.3,.17,1.08,wood);for(let k of [-1,1])box(x+k*1.39,0,z,.19,.69,.93,wood)
walls.push([x-1.7,x+1.7,z-.54,z+.54])
for(let j=0;j<4;j++)jar(x-1.34+j*.33,z,.33,.82)
for(let j=0;j<5&&x!==10;j++)box(x+.21+j*.245,.82,z,.205,.069,.32,'#d69362',j*.08)
ao(x,z,5,4)}
tent(10,11,'#b64e28');tent(18,6,'#3b7774');tent(-5,-6,'#b7804b')
for(let i=0;i<8;i++)jar(-12.3+i%2*.74,9.6+Math.floor(i/2)*.8,r(.52,.84))
for(let {g,m,a} of batches.values()){let b=new T.InstancedMesh(g,m,a.length);a.forEach(([matrix,c],i)=>{b.setMatrixAt(i,matrix);b.setColorAt(i,c)});b.castShadow=b.receiveShadow=m!==shade;scene.add(b);mesh.push(b)}
const clay=new T.Group();scene.add(clay);clay.position.set(10.32,.826,11);
let outline=new T.Shape();outline.moveTo(-.28,-.22);outline.lineTo(.28,-.22);outline.quadraticCurveTo(.35,-.22,.35,-.15);outline.lineTo(.35,.15);outline.quadraticCurveTo(.35,.22,.28,.22);outline.lineTo(-.28,.22);outline.quadraticCurveTo(-.35,.22,-.35,.15);outline.lineTo(-.35,-.15);outline.quadraticCurveTo(-.35,-.22,-.28,-.22)
const slab=new T.Mesh(new T.ExtrudeGeometry(outline,{depth:.065,bevelSize:.018,bevelThickness:.015,bevelSegments:4}),new T.MeshStandardMaterial({color:'#cf8352',map:bricks}));slab.rotation.x=-PI/2;slab.receiveShadow=true;clay.add(slab)
const holes=Array.from({length:10},(_,i)=>[5,1].map(k=>{let h=new T.Mesh(new T.CylinderGeometry(k===5?.046:.034,.01,.006,k===5?20:3),new T.MeshBasicMaterial({color:'#6c391e'}));h.position.set(-.235+i%5*.116,.081,-.08+Math.floor(i/5)*.156);h.visible=false;clay.add(h);return h}))
let flow=0,target=0;
function exhibit(i){
let group=new T.Group(),mat=new T.Matrix4(),color=new T.Color(),p=new T.Vector3();
let [x,z,w,d]=[[-17,11,.8,2.8],[-8,7,.22,1.08],[11.9,3,1.4,1.33],[10.32,11,.45,.29],[4,-21,15,13]][i];
for(let base of mesh){
if(base.material===shade||base.material===soil)continue;
let selected=[];
for(let j=0;j<base.count;j++){
base.getMatrixAt(j,mat);p.setFromMatrixPosition(mat);
if(Math.abs(p.x-x)>w||Math.abs(p.z-z)>d)continue;
if(i===2&&(p.x<11||base.geometry!==pot&&base.geometry!==cyl))continue;
if(i===4&&p.y<.55)continue;
if(i===1&&p.y<.32)continue;
if(i===3)continue;
base.getColorAt(j,color);selected.push([mat.clone(),color.clone()])}
if(!selected.length)continue;
let copy=new T.InstancedMesh(base.geometry,base.material,selected.length);selected.forEach(([m,c],j)=>{copy.setMatrixAt(j,m);copy.setColorAt(j,c)});group.add(copy)
}
if(i===1)group.add(gate.clone());if(i===3)group.add(clay.clone());
let bounds=new T.Box3().setFromObject(group),extent=bounds.getSize(new T.Vector3()).length();
group.position.copy(bounds.getCenter(new T.Vector3())).negate();
let pivot=new T.Group();pivot.add(group);pivot.scale.setScalar(4/extent);return pivot}
return {walls,mesh,exhibit,impress(a){holes.forEach(([big,small],i)=>{big.visible=a[i]===5;small.visible=a[i]===1})},setFlow(n){target=n},tick(t){clock.value=t;flow+=(target-flow)*.055;gate.position.y=.07+flow*.44;channel.position.y=-.686+.174*flow;crops.scale.y=.51+.29*flow;blades.material=plain}}
}