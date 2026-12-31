// Academy local 3D adapter; pinned Three.js, Sky, shared lab runtime.
// All geometry and materials are invented teaching illustrations, not a site reconstruction.
import * as T from 'three';
import {Sky} from '/science/oceans/vendor/Sky.js';
import {pixelRatio,fitViewport,bindOrbit,clamp} from '/science/lab-core/runtime.mjs';
import {ringPoint,SEGMENTS,WALL_HEIGHT,HUMAN_HEIGHT,wallPose,A,B} from './jericho-model.mjs';
export function createWorld(canvas,onLost){
 const r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});r.setPixelRatio(pixelRatio(devicePixelRatio||1,{cap:1.4}));r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.20;
 const scene=new T.Scene(),world=new T.Group(),inspect=new T.Group();scene.add(world,inspect);
 const camera=new T.PerspectiveCamera(52,1,.15,1300);scene.fog=new T.FogExp2(0xc5a281,.0024);
 const sky=new Sky();sky.scale.setScalar(1100);scene.add(sky);const su=sky.material.uniforms;su.turbidity.value=4.2;su.rayleigh.value=1.65;su.mieCoefficient.value=.005;su.mieDirectionalG.value=.83;
 const sun=new T.DirectionalLight(0xffdbb8,3.1),hemi=new T.HemisphereLight(0xe0e7ed,0xab8459,2.3);
 const fill=new T.DirectionalLight(0xe6c6a5,.55);fill.position.set(-70,45,80);scene.add(sun,hemi,fill);
 let seed=511;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 function texture(kind){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  const img=g.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   let row=Math.floor(y/42),xx=(x+row*48)%96,yy=y%42,n=(rnd()-.5)*21+7*Math.sin(x*.13+y*.08)+4*Math.sin(y*.46+x*.22);
   let base=kind==='stone'?[190,173,146]:kind==='mud'?[207,168,120]:kind==='plaster'?[197,158,111]:[150,111,73];
   if(kind==='stone'||kind==='mud'){const mortar=xx<3||yy<3||xx>93||yy>39;if(mortar){base=kind==='stone'?[135,118,98]:[148,108,72];n*=.5}else if(yy<7){n+=15}else if(yy>34)n-=12;const cell=Math.sin(row*77+Math.floor((x+row*48)/96)*12);n+=cell*13}
   const i=(y*256+x)*4;img.data[i]=base[0]+n;img.data[i+1]=base[1]+n*.78;img.data[i+2]=base[2]+n*.65;img.data[i+3]=255;
  }g.putImageData(img,0,0);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=Math.min(4,r.capabilities.getMaxAnisotropy());return tx;
 }
 const stoneTex=texture('stone'),mudTex=texture('mud'),sandTex=texture('sand'),plasterTex=texture('plaster');sandTex.repeat.set(90,90);
 const stone=new T.MeshStandardMaterial({color:0xe4c6a0,map:stoneTex,roughness:.96,bumpMap:stoneTex,bumpScale:.09}),mud=new T.MeshStandardMaterial({color:0xe7c39c,map:mudTex,roughness:.94,bumpMap:mudTex,bumpScale:.075}),plaster=new T.MeshStandardMaterial({color:0xe2bb91,map:plasterTex,roughness:.92,bumpMap:plasterTex,bumpScale:.07}),roof=new T.MeshStandardMaterial({color:0x9d7147,roughness:.97}),wood=new T.MeshStandardMaterial({color:0x58402a,roughness:1}),dark=new T.MeshStandardMaterial({color:0x372b23,roughness:.95}),metal=new T.MeshStandardMaterial({color:0xbe8e37,roughness:.58,metalness:.28});
 const groundGeo=new T.PlaneGeometry(660,660,164,164);groundGeo.rotateX(-Math.PI/2);const gp=groundGeo.attributes.position,colors=[],co=new T.Color(),sand0=new T.Color(0xb08b62),sand1=new T.Color(0xdac5a0);
 function elev(x,z){const q=Math.hypot(x/A,z/B);if(q<1.03)return 1.5;if(q<1.35)return 1.5*(1-(q-1.03)/.32);let d=Math.hypot(x,z);return Math.max(0,(1-Math.exp(-Math.max(0,d-75)/48))*(1.7+1.3*Math.sin(x*.045+z*.037)+1.2*Math.cos(z*.069-x*.027)))}
 for(let i=0;i<gp.count;i++){const x=gp.getX(i),z=gp.getZ(i);gp.setY(i,elev(x,z));co.copy(sand0).lerp(sand1,clamp(.46+.18*Math.sin(x*.17+z*.15)+rnd()*.22,0,1));colors.push(co.r,co.g,co.b)}
 groundGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));groundGeo.computeVertexNormals();world.add(new T.Mesh(groundGeo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,bumpMap:sandTex,bumpScale:.065})));
 // Layered dry ridges beyond the city. Not actual survey terrain.
 const ridgeMat=new T.MeshStandardMaterial({color:0xc0a58a,roughness:1});
 for(let n=0;n<3;n++){const geo=new T.PlaneGeometry(650,84,90,14);geo.rotateX(-Math.PI/2);const a=geo.attributes.position;
  for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),rise=1-Math.abs(z)/42;const h=Math.max(0,rise)*(23+n*11+17*Math.sin(x*.021+n*2)**2+8*Math.sin(x*.055+n)**2+3*Math.sin(x*.105+n));a.setY(i,h);a.setZ(i,z-138-n*64)}geo.computeVertexNormals();world.add(new T.Mesh(geo,ridgeMat));
 }
 const box=new T.BoxGeometry(1,1,1),ob=new T.Object3D(),tmp=new T.Color();
 const makeBox=(parent,x,y,z,w,h,d,mat,angle=0)=>{const b=new T.Mesh(box,mat);b.position.set(x,y,z);b.scale.set(w,h,d);b.rotation.y=angle;parent.add(b);return b};
 const walls=[];
 const visualRing=a=>{const p=ringPoint(a),f=1+.027*Math.sin(a*3+.4)+.018*Math.cos(a*5);return {x:p.x*f,z:p.z*f}};
 // Three separate courses of stone and mudbrick. Instanced for mobile.
 const lower=new T.InstancedMesh(box,stone,SEGMENTS*2),upper=new T.InstancedMesh(box,mud,SEGMENTS*3),cap=new T.InstancedMesh(box,mud,SEGMENTS);world.add(lower,upper,cap);
 for(let i=0;i<SEGMENTS;i++){const p=visualRing(i*2*Math.PI/SEGMENTS),q=visualRing((i+1)*2*Math.PI/SEGMENTS),x=(p.x+q.x)/2,z=(p.z+q.z)/2,len=Math.hypot(q.x-p.x,q.z-p.z)+.055,angle=-Math.atan2(q.z-p.z,q.x-p.x),phi=(i+.5)*2*Math.PI/SEGMENTS;walls.push({x,z,len,angle,phi,delay:rnd()*.26,variation:rnd()});}
 function wall(progress){for(let i=0;i<SEGMENTS;i++){const w=walls[i],nx=Math.cos(w.phi),nz=Math.sin(w.phi);for(let k=0;k<2;k++){const f=wallPose(progress,w.delay*.35).e;ob.position.set(w.x*(1.035-k*.032)+nx*f*(k*.7+.3),1.5+.65+k*1.15-f*(.16+k*.55),w.z*(1.035-k*.032)+nz*f*(k*.7+.3));ob.rotation.set(f*.08,w.angle+f*.08,0);ob.scale.set(w.len+.09,1.15,3.7-k*.35);ob.updateMatrix();lower.setMatrixAt(i*2+k,ob.matrix);lower.setColorAt(i*2+k,tmp.setHSL(.09,.13,.82+w.variation*.09))}
  for(let k=0;k<3;k++){const f=wallPose(progress,w.delay+k*.05).e,ht=1.65,dy=3.8+.825+k*ht;ob.position.set(w.x+nx*f*(1.45+k*1.3),dy*(1-f)+(1.2+k*.25)*f,w.z+nz*f*(1.45+k*1.3));ob.rotation.set(f*(.44+k*.22),w.angle+f*(w.variation-.5)*.76,f*(w.variation-.5)*.8);ob.scale.set(w.len+.05,ht,2.1);ob.updateMatrix();upper.setMatrixAt(i*3+k,ob.matrix);upper.setColorAt(i*3+k,tmp.setHSL(.09,.12,.81+w.variation*.16))}
  const f=wallPose(progress,w.delay+.18).e;ob.position.set(w.x+nx*f*5.8,9.2*(1-f)+1.2*f,w.z+nz*f*5.8);ob.rotation.set(f*.9,w.angle+f*.5,f*.62);ob.scale.set(w.len*(i%7===0?.83:1.02),i%7===0?.62:.23,2.15);ob.updateMatrix();cap.setMatrixAt(i,ob.matrix);cap.setColorAt(i,tmp.setHSL(.09,.13,.82+w.variation*.17))}
  for(const m of [lower,upper,cap]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.frustumCulled=false}
 }
 // Low, flat-roofed dwellings and courtyards; one mesh per material via instancing.
 const homes=[],roofs=[],openings=[],parapets=[],beams=[];
 for(let iz=-3;iz<=3;iz++)for(let ix=-4;ix<=4;ix++){let x=ix*6.5+(rnd()-.5)*1.1,z=iz*5.65+(rnd()-.5)*.7;if((x/30)**2+(z/21.5)**2>.92||Math.abs(x)<3&&Math.abs(z)<5)continue;let w=3.5+rnd()*2.6,d=3.3+rnd()*1.7,h=2.3+rnd()*2.0,y=1.52;homes.push([x,y+h/2,z,w,h,d]);roofs.push([x,y+h+.13,z,w+.16,.26,d+.16]);parapets.push([x,y+h+.45,z-d/2,w,.68,.25],[x,y+h+.45,z+d/2,w,.68,.25],[x-w/2,y+h+.45,z,.25,.68,d],[x+w/2,y+h+.45,z,.25,.68,d]);openings.push([x-.6,y+.8,z+d/2+.014,.8,1.6,.08],[x+w*.27,y+1.9,z+d/2+.02,.52,.48,.08]);for(let j=0;j<3;j++)beams.push([x-w/3+j*w/3,y+h-.12,z+d/2+.13,.13,.13,.36]);}
 function batch(items,mat){let m=new T.InstancedMesh(box,mat,items.length);items.forEach((b,i)=>{ob.position.set(...b.slice(0,3));ob.rotation.set(0,0,0);ob.scale.set(...b.slice(3));ob.updateMatrix();m.setMatrixAt(i,ob.matrix);m.setColorAt(i,tmp.setScalar(.83+rnd()*.17))});world.add(m);return m}
 batch(homes,plaster);batch(roofs,roof);batch(parapets,plaster);batch(openings,dark);batch(beams,wood);
 // Small scale reference figures outside the modeled city. No battle depiction.
 const people=new T.Group();
 const robeMats=[0x9a6040,0x697b73,0xd5c0a1,0x546674,0xac8764].map(color=>new T.MeshStandardMaterial({color,roughness:.9}));
 const headG=new T.SphereGeometry(.115,8,6),bodyG=new T.CylinderGeometry(.16,.28,1.26,8),skin=new T.MeshStandardMaterial({color:0xb8865c,roughness:.9}),scarf=new T.MeshStandardMaterial({color:0xd9c3a1,roughness:.9});
 const hoodG=new T.SphereGeometry(.132,8,6,0,Math.PI*2,0,Math.PI*.63);
 const marchers=Array.from({length:32},(_,i)=>{
  const g=new T.Group();
  const body=new T.Mesh(bodyG,robeMats[i%5]),head=new T.Mesh(headG,skin),hood=new T.Mesh(hoodG,scarf);
  body.scale.y=.86;body.position.y=.78;head.position.y=hood.position.y=1.45;g.add(body,head,hood);people.add(g);
  return {g,offset:Math.floor(i/4)*.046+rnd()*.007,lane:(i%4-1.5)*1.1};
 });
 world.add(people);
 const legs=new T.InstancedMesh(box,wood,64);
 legs.frustumCulled=false;people.add(legs);
 function march(laps){
  let i=0;
  for(const {g,offset,lane} of marchers){
   const a=1.12+(laps%1)*Math.PI*2-offset,x=(A+11+lane)*Math.cos(a),z=(B+11+lane)*Math.sin(a);
   g.position.set(x,elev(x,z)+.045*Math.abs(Math.sin((laps-offset)*Math.PI*32)),z);
   g.rotation.y=-a;
   const stride=Math.sin(2*Math.PI*(laps*17-offset*3-lane*.21));
   g.children[0].rotation.z=.09*stride;
   for(const side of [-1,1]){
    ob.position.copy(g.position);
    ob.position.x+=side*(.105*Math.cos(a)-.15*stride*Math.sin(a));
    ob.position.z+=side*(.105*Math.sin(a)+.15*stride*Math.cos(a));
    ob.position.y+=.18;ob.rotation.set(0,-a,.64*stride*side,'YXZ');
    ob.scale.set(.105,.39,.11);ob.updateMatrix();legs.setMatrixAt(i++,ob.matrix);
   }
  }
  legs.instanceMatrix.needsUpdate=true;
 }
 march(0);
 // Palms and oasis gardens: original low-poly palm shapes, terrain landmarks.
 const trunkG=new T.CylinderGeometry(.15,.31,1,7),leafMat=new T.MeshStandardMaterial({color:0x49603a,side:T.DoubleSide,roughness:.96});
 function palm(x,z,h){const group=new T.Group();group.position.set(x,elev(x,z),z);const trunk=new T.Mesh(trunkG,wood);trunk.scale.y=h;trunk.position.y=h*.5;group.add(trunk);
  for(let k=0;k<7;k++){const pts=[],idx=[],a=k*2*Math.PI/7+rnd()*.1,len=2.9+rnd()*1.4;for(let j=0;j<8;j++){const t=j/7,rad=t*len,yy=h+.8*Math.sin(Math.PI*t)-1.1*t*t,width=.4*Math.sin(Math.PI*t);pts.push(Math.cos(a)*rad-Math.sin(a)*width,yy,Math.sin(a)*rad+Math.cos(a)*width,Math.cos(a)*rad+Math.sin(a)*width,yy,Math.sin(a)*rad-Math.cos(a)*width);if(j<7){let s=j*2;idx.push(s,s+1,s+2,s+2,s+1,s+3)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();group.add(new T.Mesh(g,leafMat))}world.add(group)}
 for(let i=0;i<26;i++){let x=54+rnd()*36,z=-27+rnd()*51;if(i>17){x=-53-rnd()*20;z=-25+rnd()*35}palm(x,z,4.4+rnd()*3.5)}
 const pool=new T.Mesh(new T.CircleGeometry(8,36),new T.MeshStandardMaterial({color:0x4c8e96,roughness:.4,metalness:.15}));pool.rotation.x=-Math.PI/2;pool.position.set(68,1.2,2);world.add(pool);
 const rockGeo=new T.DodecahedronGeometry(.7,0),rockMat=new T.MeshStandardMaterial({color:0x947257,roughness:1}),rocks=new T.InstancedMesh(rockGeo,rockMat,90);for(let i=0;i<90;i++){let a=rnd()*Math.PI*2,d=51+rnd()*58,x=Math.cos(a)*d,z=Math.sin(a)*d,s=.3+rnd()*.8;ob.position.set(x,elev(x,z)+s*.12,z);ob.rotation.set(rnd(),rnd()*6.28,rnd());ob.scale.set(s,s*.5,s);ob.updateMatrix();rocks.setMatrixAt(i,ob.matrix)}world.add(rocks);
 // Holographic inspector: original local adapter, not a released shared SDK.
 const holoMat=new T.MeshBasicMaterial({color:0x4edfde,transparent:true,opacity:.20,depthWrite:false}),lineMat=new T.LineBasicMaterial({color:0x85f8ee,transparent:true,opacity:.83});
 const holograms={};
 function holoBox(g,x,y,z,w,h,d){const m=new T.Mesh(box,holoMat);m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);const edge=new T.LineSegments(new T.EdgesGeometry(box),lineMat);edge.position.copy(m.position);edge.scale.copy(m.scale);g.add(edge)}
 const wg=new T.Group();for(let k=0;k<2;k++)holoBox(wg,0,.6+k*1.1,0,6,1.1,3.8-k*.5);for(let k=0;k<3;k++)for(let j=0;j<4;j++)holoBox(wg,-2.25+j*1.5,2.95+k*1.65+(k===2?.15:0),0,1.45,1.55,2.05);holoBox(wg,0,7.65,0,6,.6,2.1);holograms.wall=wg;
 const hg=new T.Group();holoBox(hg,0,1.6,0,5,3.2,4);holoBox(hg,0,3.35,0,5.2,.3,4.2);holoBox(hg,0,1,2.04,.9,2,.12);holoBox(hg,0,3.7,-2,5.2,.55,.25);holograms.house=hg;
 const bg=new T.Group();for(let z=0;z<3;z++)for(let x=0;x<4;x++)holoBox(bg,(x-1.5)*1.3,1+z*.7,(z%2)*.18,1.25,.65,.9);holograms.brick=bg;
 for(const group of Object.values(holograms)){inspect.add(group);group.visible=false}
 const grid=new T.GridHelper(30,30,0x63c7d0,0x163d48);grid.material.opacity=.55;grid.material.transparent=true;inspect.add(grid);inspect.visible=false;
 let view='aerial',yaw=.56,pitch=.62,walkAngle=Math.PI/2,part='wall',daylight='dawn',last=-1,zoom=1;
 function look(){if(view==='inspect'){const rad=17*zoom;camera.position.set(Math.sin(yaw)*rad*Math.cos(pitch),3+Math.sin(pitch)*rad,Math.cos(yaw)*rad*Math.cos(pitch));camera.lookAt(0,part==='wall'?4:2,0)}
  else if(view==='ground'){const a=walkAngle,x=(A+19)*Math.cos(a),z=(B+19)*Math.sin(a);camera.position.set(x,elev(x,z)+1.75,z);const t=a+Math.PI+yaw;camera.lookAt(x+Math.cos(t)*20,3.8+Math.sin(pitch)*20,z+Math.sin(t)*20)}
  else{const rad=89*zoom;camera.position.set(Math.sin(yaw)*rad*Math.cos(pitch),5+Math.sin(pitch)*rad,Math.cos(yaw)*rad*Math.cos(pitch));camera.lookAt(0,3,0)}}
 function render(){if(fitViewport(r,canvas,camera)){camera.updateProjectionMatrix();r.render(scene,camera)}}
 function light(value){daylight=value;const night=value==='night',angle=value==='dawn'?22:night?18:43,az=value==='dawn'?-1.0:-.6,dir=new T.Vector3(Math.sin(az)*Math.cos(angle*Math.PI/180),Math.sin(angle*Math.PI/180),-Math.cos(az)*Math.cos(angle*Math.PI/180));sun.position.copy(dir).multiplyScalar(120);su.sunPosition.value.copy(dir);sun.color.set(night?0x99bafa:value==='dawn'?0xffc18a:0xfff1dd);sun.intensity=night?1.15:3.1;hemi.intensity=night?.95:2.55;scene.background=new T.Color(view==='inspect'?0x071725:night?0x14243b:0xc4c9c6);scene.fog.color.set(view==='inspect'?0x071725:night?0x263d59:0xc9ad8d);sky.visible=!night&&view!=='inspect';render()}
 function setView(v){track=true;view=v;world.visible=v!=='inspect';inspect.visible=v==='inspect';zoom=1;yaw=v==='ground'?0:.56;pitch=v==='ground'?0:v==='inspect'?.36:.47;look();light(daylight)}
 function setPart(p){part=p;for(const [id,g] of Object.entries(holograms))g.visible=id===p;setView('inspect')}
 const unbind=bindOrbit(canvas,{move(dx,dy){track=false;yaw-=dx*.007;pitch=clamp(pitch+dy*.006,view==='ground'?-.45:.06,view==='ground'?.45:1.2);look();render()},reset(){setView(view)}});
 function step(d){if(view==='ground'){walkAngle+=d*.13;look();render()}}
 function magnify(d){if(view==='ground')return;zoom=clamp(zoom*d,.6,1.7);look();render()}
 let lastFollow=false,track=true;
 function update(progress,laps=0,following=false){
  march(laps);
  if(view==='aerial'&&following&&track){
   // Keep the procession on the near side of the wall through a full circuit.
   const a=1.12+(laps%1)*Math.PI*2-.16+.18*Math.sin(laps*2*Math.PI);
   yaw=Math.PI/2-a;pitch=.52;
   const cx=A*Math.cos(a),cz=B*Math.sin(a);
   camera.position.set(cx+34*zoom*Math.cos(a),13*zoom,cz+34*zoom*Math.sin(a));
   camera.lookAt(cx+6*Math.cos(a),2.1,cz+6*Math.sin(a));
  }
  if(view==='aerial'&&!following&&lastFollow)setView('aerial');
  lastFollow=following;
  if(progress!==last){wall(progress);last=progress}render()}
 const lost=e=>{e.preventDefault();onLost()};canvas.addEventListener('webglcontextlost',lost);wall(0);holograms.wall.visible=true;setView('aerial');
 function dispose(){unbind();canvas.removeEventListener('webglcontextlost',lost);scene.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}});for(const t of [stoneTex,mudTex,sandTex,plasterTex])t.dispose();r.dispose()}
 return {setView,setPart,step,magnify,setLight:light,update,render,dispose};
}
