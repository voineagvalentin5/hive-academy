import * as THREE from 'three';
import {waveSpectrum} from './wave-spectrum.mjs';
import {pressure,light} from './depth-model.mjs';
// Local illustrative optical scene, sampled instruments from selected V17 cell.
// Spectral sea state is independent of regional stress/current equations.
export function localOptics(reading,fraction=0){const depth=Math.max(0,Math.min(1,fraction))*reading.depth,l=depth<reading.interfaceDepth?0:1;return {depth,layer:l,temperature:reading.layers[l].temperature,salinity:reading.layers[l].salinity,pressure:pressure(depth),solar:light(depth)}}
export function localOcean(scene){
 const group=new THREE.Group();group.visible=false;scene.add(group);
 const n=32,tile=40,spectrum=waveSpectrum(n,tile,10,.3,42),geom=new THREE.PlaneGeometry(tile,tile,n,n);geom.rotateX(-Math.PI/2);
 const material=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{sun:{value:new THREE.Vector3(-.35,.55,-.75).normalize()},under:{value:0},atten:{value:1},time:{value:0}},vertexShader:`
 varying vec3 vWorld;varying vec3 vNormal;void main(){vWorld=(modelMatrix*vec4(position,1.0)).xyz;vNormal=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.0);}`,fragmentShader:`
 uniform vec3 sun;uniform float under,atten,time;varying vec3 vWorld;varying vec3 vNormal;
 void main(){vec3 V=normalize(cameraPosition-vWorld);vec3 N=normalize(vNormal+vec3(.045*sin(vWorld.x*2.4+time),0.,.045*cos(vWorld.z*2.1-time)));if(!gl_FrontFacing)N=-N;
 float f=.02+.98*pow(1.-clamp(dot(N,V),0.,1.),5.);vec3 R=reflect(-V,N);
 vec3 sky=mix(vec3(.68,.79,.86),vec3(.09,.31,.57),clamp(R.y,0.,1.));float spec=pow(max(0.,dot(R,sun)),180.);
 vec3 water=mix(vec3(.005,.12,.17),sky,f)+vec3(1.,.86,.59)*spec*2.2;
 if(under>.5)water=mix(vec3(.012,.05,.09),vec3(.09,.39,.51),atten*.8)*(.5+.5*abs(dot(N,V)));
 float dist=length(cameraPosition-vWorld);float fog=1.-exp(-dist*(under>.5?.085:.012));water=mix(water,under>.5?vec3(.01,.045,.07):vec3(.54,.69,.79),fog);gl_FragColor=vec4(water,1.);
 #include <colorspace_fragment>
 }`});
 // Extend the horizon with repeated spectral tile; same mesh and phase, no seams hidden by fabricated coast.
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const m=new THREE.Mesh(geom,material);m.position.set(i*tile,-1.7,j*tile);m.frustumCulled=false;group.add(m)}
 const sky=new THREE.Mesh(new THREE.SphereGeometry(95,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{under:{value:0},atten:{value:1}},vertexShader:`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 vDir;uniform float under,atten;void main(){vec3 d=normalize(vDir);float y=max(0.,d.y);vec3 c=mix(vec3(.57,.70,.79),vec3(.055,.24,.48),pow(y,.55));float s=pow(max(0.,dot(d,normalize(vec3(-.35,.55,-.75)))),550.);c+=vec3(1.,.85,.55)*s*4.;if(under>.5)c=mix(vec3(.003,.012,.022),vec3(.035,.20,.29),atten*(.35+.65*y));gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}));
 sky.renderOrder=-10;group.add(sky);
 const sand=new THREE.PlaneGeometry(36,36,64,64);sand.rotateX(-Math.PI/2);const p=sand.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,.11*Math.sin(x*1.6+z*.8)+.08*Math.cos(z*2.1)+.2*Math.sin(x*.24)*Math.cos(z*.31))}sand.computeVertexNormals();
 const bed=new THREE.Mesh(sand,new THREE.MeshStandardMaterial({color:0x7e7463,roughness:1}));bed.position.y=-4;group.add(bed);const lamp=new THREE.SpotLight(0xd4edff,110,24,.65,.7,2);lamp.position.set(0,1,0);lamp.target.position.set(0,-4,-7);group.add(lamp,lamp.target);
 const pts=new Float32Array(600*3);let seed=42;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}for(let i=0;i<pts.length;i++)pts[i]=(rand()-.5)*24;
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pts,3));const particles=new THREE.Points(pg,new THREE.PointsMaterial({color:0xa3c8d3,size:.035,transparent:true,opacity:.46,depthWrite:false}));group.add(particles);
 let mode='tabletop',reading=null,fraction=0,t=0,last=0,stamp=0,motion=true;
 function configure(m,r,f,animate){mode=m;reading=r;fraction=m==='underwater'?f:0;motion=animate;group.visible=m!=='tabletop';const under=m==='underwater',q=r?localOptics(r,fraction):null,att=q?Math.sqrt(q.solar):1;material.uniforms.under.value=sky.material.uniforms.under.value=under?1:0;material.uniforms.atten.value=sky.material.uniforms.atten.value=att;bed.visible=under&&q&&r.depth-q.depth<25;bed.position.y=q?-Math.max(1,r.depth-q.depth):-4;particles.visible=under;lamp.visible=under;for(const child of group.children)if(child.geometry===geom){child.visible=!under||!!q&&q.depth<15;child.position.y=under&&q?q.depth:-1.7}return q}
 function update(now){if(!group.visible)return;const dt=last?Math.min(.05,(now-last)/1000):0;last=now;if(motion)t+=dt;if(now-stamp>75||stamp===0){stamp=now;const f=spectrum.frame(t,.4),p=geom.attributes.position;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const k=(j%n)*n+i%n;p.setXYZ(j*(n+1)+i,-tile/2+i*tile/n+f.dx[k],f.height[k],-tile/2+j*tile/n+f.dy[k])}p.needsUpdate=true;geom.computeVertexNormals()}material.uniforms.time.value=t;if(reading){const l=localOptics(reading,fraction).layer,q=reading.layers[l];particles.position.x=(q.east*t)%4;particles.position.z=(-q.north*t)%4}}
 return {configure,update,stats:()=>({mode,depth:reading?localOptics(reading,fraction).depth:0,tiles:25,spectralGrid:n})};
}
