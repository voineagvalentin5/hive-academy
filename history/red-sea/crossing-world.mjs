// Academy-owned illustrative renderer. The wet/dry solver lives in crossing-model.mjs.
import * as THREE from 'three';
import {Sky} from '/science/oceans/vendor/Sky.js';
import {spectralSea} from '/science/oceans/spectral-sea.mjs';
import {foamStep} from '/science/oceans/foam-model.mjs';
import {opticalCoefficients} from '/science/oceans/underwater-optics.mjs';
import {pixelRatio,fitViewport,bindOrbit,clamp} from '/science/lab-core/runtime.mjs';
import {depthAt,dryWidth,LENGTH,BASE,N,DX,xAt} from './crossing-model.mjs';
export function createWorld(canvas,onLost){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
 renderer.setPixelRatio(pixelRatio(window.devicePixelRatio||1,{cap:1.35}));
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(58,1,.2,850);
 scene.fog=new THREE.FogExp2(0x626f79,.0032);
 const sky=new Sky();sky.scale.setScalar(700);scene.add(sky);
 const skyU=sky.material.uniforms; skyU.turbidity.value=5;skyU.rayleigh.value=2.2;skyU.mieCoefficient.value=.006;skyU.mieDirectionalG.value=.82;
 const sun=new THREE.DirectionalLight(0xffd9a2,2.2);const hemi=new THREE.HemisphereLight(0xa1c6df,0x60401f,1.8);scene.add(sun,hemi);
 const rim=new THREE.DirectionalLight(0x47bdc9,.6);rim.position.set(-45,20,30);scene.add(rim);
 let seed=83;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 // Terrain is flat over the actual modeled transect; rising shores outside are illustrative.
 function bed(x,z){
   const inland=Math.max(0,Math.abs(z)-62);
   return inland===0?0:Math.min(32,(inland*.44)+Math.pow(inland/52,1.5)*(3+5*Math.sin(x*.065)**2)+Math.sin(x*.17+z*.13)*Math.min(2,inland*.17))*(.42+.58*(1.-Math.exp(-x*x/520)));
 }
 const grain=document.createElement('canvas');grain.width=grain.height=128;
 const gc=grain.getContext('2d'),pixels=gc.createImageData(128,128);
 for(let i=0;i<128*128;i++){const x=i%128,y=i>>7,v=100+60*random()+30*Math.sin(y*.42+Math.sin(x*.16)*2);pixels.data.set([v,v,v,255],4*i)}
 gc.putImageData(pixels,0,0);const sandTexture=new THREE.CanvasTexture(grain);sandTexture.wrapS=sandTexture.wrapT=THREE.RepeatWrapping;sandTexture.repeat.set(74,68);
 const sand=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91,bumpMap:sandTexture,bumpScale:.22});
 const terrain=new THREE.PlaneGeometry(315,270,160,128);terrain.rotateX(-Math.PI/2);
 const tp=terrain.attributes.position,colors=[],c0=new THREE.Color(0x89633e),c1=new THREE.Color(0xd6a36a),c=new THREE.Color();
 for(let i=0;i<tp.count;i++){let x=tp.getX(i),z=tp.getZ(i);tp.setY(i,bed(x,z)-.04);
  const dirt=.28+.2*Math.sin(z*.66+Math.sin(x*.2)*1.8)+.15*Math.sin(x*.4+z*.36)+random()*.2;
  c.copy(c0).lerp(c1,clamp(dirt+Math.min(.35,Math.max(0,Math.abs(z)-60)/80),0,1));colors.push(c.r,c.g,c.b);
 }
 terrain.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();scene.add(new THREE.Mesh(terrain,sand));
 // Instanced rough sandstone boulders at the shoulders and hills, never blocking the dry center.
 const rocks=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:0x9a7551,roughness:.95}),180),obj=new THREE.Object3D();
 for(let i=0;i<rocks.count;i++){let z=(random()-.5)*180,x=(random()>.5?1:-1)*(16+random()*110),s=.3+random()*2.3;obj.position.set(x,bed(x,z)+s*.17,z);obj.rotation.set(random(),random()*6.28,random());obj.scale.set(s*1.7,s*.7,s);obj.updateMatrix();rocks.setMatrixAt(i,obj.matrix);rocks.setColorAt(i,new THREE.Color().setHSL(.09+random()*.035,.27+random()*.2,.32+random()*.2))}scene.add(rocks);
 // Surface mesh is exactly connected to cross-section samples, including wet/dry edges.
 const cols=N+2,rows=61,vertexCount=cols*rows,positions=new Float32Array(vertexCount*3),normals=new Float32Array(vertexCount*3),depths=new Float32Array(vertexCount),index=[];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){let k=j*cols+i;positions[k*3]=i===0?-LENGTH/2:i===cols-1?LENGTH/2:xAt(i-1);positions[k*3+2]=-78+156*j/(rows-1);normals[k*3+1]=1;if(j<rows-1&&i<cols-1){let a=k,b=k+1,d=k+cols,e=d+1;index.push(a,d,b,b,d,e)}}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('normal',new THREE.BufferAttribute(normals,3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('wetDepth',new THREE.BufferAttribute(depths,1));geo.setIndex(index);geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,12,0),170);
 const extinction=opticalCoefficients(.035).extinction;
 const u={time:{value:0},sunDir:{value:new THREE.Vector3()},skyColor:{value:new THREE.Color()},horizon:{value:new THREE.Color()},illum:{value:new THREE.Color()},extinction:{value:new THREE.Vector3(...extinction)},foam:{value:0}};
 const waterMat=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,vertexShader:`
 attribute float wetDepth;varying vec3 p;varying vec3 n;varying float h;
 void main(){p=position;n=normal;h=wetDepth;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 uniform float time;uniform vec3 sunDir,skyColor,horizon,illum,extinction;uniform float foam;
 varying vec3 p;varying vec3 n;varying float h;
 float hash(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fbm(vec2 p){return .57*noise(p)+.28*noise(p*2.1)+.15*noise(p*4.2);}
 void main(){
  if(h<.025)discard;
  vec3 N=normalize(n),V=normalize(cameraPosition-p);if(dot(N,V)<0.)N=-N;
  float steep=1.-abs(N.y);vec2 uv=mix(p.xz*.5,vec2(p.z*.85,p.y*.18+time*.65),smoothstep(.25,.7,steep));
  float a=fbm(uv+vec2(time*.14,-time*.18)),b=fbm(uv*2.4+vec2(-time*.15,time*.3));
  N=normalize(N+vec3((a-.5)*.22,(b-.5)*.17,(b-.5)*.27));
  float fresnel=.02+.98*pow(1.-clamp(dot(N,V),0.,1.),5.);
  vec3 R=reflect(-V,N),sky=mix(horizon,skyColor,smoothstep(0.,.75,R.y));
  vec3 trans=exp(-extinction*max(1.,h)*.3);
  vec3 body=mix(vec3(.003,.035,.065),vec3(.012,.19,.215)*(.43+.57*trans),clamp(steep*.66+h*.015,0.,1.));body+=vec3(.006,.06,.07)*steep*smoothstep(8.,27.,p.y);
  float flow=smoothstep(.64,.85,a)*steep;float edge=1.-smoothstep(.12,1.1,h);
  float white=clamp(flow*.50+edge*.68+foam*smoothstep(.69,.90,b)*.40,0.,.9);
  vec3 col=mix(body,sky,fresnel*.8);col+=illum*pow(max(dot(R,sunDir),0.),75.)*.65;
  col=mix(col,vec3(.61,.75,.79)*illum,white);
  float mist=1.-exp(-pow(length(cameraPosition-p)*.005,2.));col=mix(col,horizon,mist*.68);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const water=new THREE.Mesh(geo,waterMat);scene.add(water);
 // Small human silhouettes give a human scale, not historical population estimates.
 const crowdCount=64,robes=new THREE.InstancedMesh(new THREE.ConeGeometry(.24,1.26,8),new THREE.MeshStandardMaterial({roughness:.9}),crowdCount),heads=new THREE.InstancedMesh(new THREE.SphereGeometry(.13,8,6),new THREE.MeshStandardMaterial({color:0xb7855e,roughness:.9}),crowdCount);
 const people=Array.from({length:crowdCount},(_,i)=>({lane:(random()-.5)*16,rank:Math.floor(i/8),offset:random()*3}));
 for(let i=0;i<crowdCount;i++)robes.setColorAt(i,new THREE.Color().setHSL(.06+random()*.12,.25+random()*.25,.2+random()*.25));scene.add(robes,heads);
 const torches=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:0xffc17b,size:.65,sizeAttenuation:true,transparent:true,opacity:.9,depthWrite:false}));const torchPos=new Float32Array(12*3);torches.geometry.setAttribute('position',new THREE.BufferAttribute(torchPos,3));torches.frustumCulled=false;scene.add(torches);
 const pillar=new THREE.Mesh(new THREE.CylinderGeometry(1.5,5,42,22,8,true),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:u.time,night:{value:1}},vertexShader:`varying vec2 v;void main(){v=uv;vec3 p=position;p.x+=sin(p.y*.17+v.x*6.)*1.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:`uniform float t,night;varying vec2 v;void main(){float a=sin(v.y*3.14159)*(.28+.18*sin(v.x*22.+v.y*12.-t*2.));vec3 c=mix(vec3(.55,.65,.77),vec3(1.,.46,.13),night);gl_FragColor=vec4(c,a*.58);}`}));
 pillar.position.set(-9,22,68);scene.add(pillar);
 const sea=spectralSea({n:16,wind:10,depth:BASE,direction:0,chop:.45});
 let view='shore',yaw=0,pitch=.24,walkZ=38,cameraWalk=false,light='night',foam=0,lastT=-1,lastState=null;
 function look(){
   if(view==='walk'){camera.position.set(0,1.65,walkZ);camera.lookAt(Math.sin(yaw)*25,1.65+Math.sin(pitch)*25,walkZ-Math.cos(yaw)*25);return}
   const radius=view==='aerial'?126:100,targetZ=view==='aerial'?-5:-17;
   camera.position.set(Math.sin(yaw)*radius*Math.cos(pitch),Math.sin(pitch)*radius+8,targetZ+Math.cos(yaw)*radius*Math.cos(pitch));camera.lookAt(0,view==='aerial'?1:8,targetZ);
 }
 const setView=v=>{view=v;cameraWalk=v==='walk';yaw=v==='aerial'?.58:0;pitch=v==='aerial'?.75:v==='walk'?0:.21;look()};
 bindOrbit(canvas,{move(dx,dy){yaw-=dx*.007;pitch=clamp(pitch+dy*.006,view==='walk'?-.55:.08,view==='walk'?.55:1.2);look();render()},reset(){setView(view);render()}});
 function setLight(v){light=v;const night=v==='night';const dawn=v==='dawn';const angle=night?15:dawn?7:42,azimuth=night?-.35:-.8;
  const dir=new THREE.Vector3(Math.sin(azimuth)*Math.cos(angle*Math.PI/180),Math.sin(angle*Math.PI/180),-Math.cos(azimuth)*Math.cos(angle*Math.PI/180));
  sky.visible=!night;scene.background=new THREE.Color(night?0x142944:0xbacbd1);skyU.sunPosition.value.copy(dir);sun.position.copy(dir).multiplyScalar(170);sun.color.set(night?0xa2c7ff:dawn?0xffc287:0xffead1);sun.intensity=night?1.05:2.8;hemi.color.set(night?0x708faf:0xcee6ef);hemi.intensity=night?.88:1.8;
  u.sunDir.value.copy(dir);u.skyColor.value.set(night?0x123351:dawn?0x6a9fc2:0x6aa6cf);u.horizon.value.set(night?0x2c5268:dawn?0xc48a61:0xaabfc5);u.illum.value.set(night?0x9fc9ed:dawn?0xffd3a4:0xfff5df);scene.fog.color.copy(u.horizon.value);pillar.material.uniforms.night.value=night?1:0;torches.visible=night;render();
 }
 function render(){if(fitViewport(renderer,canvas,camera)){camera.updateProjectionMatrix();renderer.render(scene,camera)}}
 function update(s,t,chapter,progress){
  const dt=lastT<0?0:Math.min(.2,Math.max(0,t-lastT));const changed=s!==lastState||Math.abs(t-lastT)>.07;
  if(changed||lastT<0){
   const f=sea.frame(t);foam=foamStep(foam,Math.min(1,(Math.max(...s.h)-BASE)/18),dt,10);u.foam.value=foam;u.time.value=t;
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const k=j*cols+i,x=i===0?-LENGTH/2:i===cols-1?LENGTH/2:xAt(i-1),z=positions[k*3+2],h=depthAt(s,x),wave=sea.sample(f,x,z,t),fade=1-THREE.MathUtils.smoothstep(Math.abs(z),62,78),steep=Math.min(1,Math.abs(depthAt(s,x+DX)-depthAt(s,x-DX))/16);depths[k]=h*fade;positions[k*3]=x+Math.sign(x)*steep*Math.sin(z*.24+t*.62)*.48;positions[k*3+1]=fade*(h+clamp(wave.height,-.65,.65)*Math.min(1,h/3)+steep*Math.min(1,h/4)*(.72*Math.sin(z*.28-t*1.2)+.28*Math.sin(z*.77+t*1.7)));}
   geo.attributes.position.needsUpdate=true;geo.attributes.wetDepth.needsUpdate=true;geo.computeVertexNormals();lastState=s;lastT=t;
  }
  for(let i=0;i<crowdCount;i++){
    const p=people[i],canCross=dryWidth(s)>18,move=chapter===3&&canCross?progress:0;
    const z=chapter>=4?-80-p.rank*.8:75+p.rank*.8+p.offset-140*move,x=p.lane;
    const y=Math.max(0,bed(x,z));obj.rotation.set(0,0,0);obj.scale.setScalar(1);obj.position.set(x,y+.63,z);obj.updateMatrix();robes.setMatrixAt(i,obj.matrix);obj.position.y=y+1.4;obj.updateMatrix();heads.setMatrixAt(i,obj.matrix);
    if(i<12){torchPos[i*3]=x+.4;torchPos[i*3+1]=y+1.65;torchPos[i*3+2]=z}
  }
  robes.instanceMatrix.needsUpdate=heads.instanceMatrix.needsUpdate=true;robes.frustumCulled=heads.frustumCulled=false;torches.geometry.attributes.position.needsUpdate=true;
  pillar.visible=chapter===1||chapter===2;pillar.position.z=chapter===1?86:68;
  if(cameraWalk&&dryWidth(s)<18)setView('shore');render();
 }
 function walk(direction){if(view!=='walk')return;walkZ=clamp(walkZ-direction*6,-55,55);look();render()}
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost()});
 setView('shore');setLight('night');
 return {update,render,setView,setLight,walk,dispose:()=>renderer.dispose()};
}
