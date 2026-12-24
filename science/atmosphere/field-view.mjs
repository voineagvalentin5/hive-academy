// Two pictures of one calculated field on a periodic square: a map from above, and a lit surface you can turn.
// Both only read the numbers they are given. Colors are blended between grid points; no value is changed.
import * as THREE from '/tour/vendor/build/three.module.js';
import {bindOrbit,orbitStep} from '../lab-core/runtime.mjs';

const LOW=[56,124,186],ZERO=[16,35,55],HIGH=[232,181,106],ARROW='#f6ead2';
/** the color of a value between -1 and 1, the same as the legend under the map */
export function fieldColor(a){const p=Math.min(1,Math.abs(a)),c=a<0?LOW:HIGH;return ZERO.map((x,i)=>Math.round(x+(c[i]-x)*p))}

/** values, u, v: n by n, south row first. full: the value that gets the full color. arrow: sides of the square per m/s. */
export function paintFieldMap(canvas,{n,values,u,v,full,arrow,every=4,first=2,key}){
  const w=Math.round(canvas.clientWidth),h=Math.round(canvas.clientHeight);if(!w||!h)return;
  const ctx=canvas.getContext('2d'),dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  // one pixel per grid point plus a copied edge all round, then enlarged smoothly
  const m=n+2,small=new OffscreenCanvas(m,m),s=small.getContext('2d'),image=s.createImageData(m,m);
  for(let j=0;j<m;j++)for(let i=0;i<m;i++){const c=fieldColor(values[((n-j+n)%n)*n+(i-1+n)%n]/full);image.data.set([c[0],c[1],c[2],255],4*(j*m+i))}
  s.putImageData(image,0,0);
  const pad=26,side=Math.min(w,h)-2*pad,cell=side/n;ctx.save();ctx.beginPath();ctx.roundRect(pad,pad,side,side,6);ctx.clip();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(small,pad-cell,pad-cell,cell*m,cell*m);
  ctx.strokeStyle=ARROW;ctx.lineWidth=1.25;ctx.lineCap='round';
  for(let j=first;j<n;j+=every)for(let i=first;i<n;i+=every){const p=j*n+i,x=pad+(i+.5)*cell,y=pad+(n-j-.5)*cell,dx=u[p]*side*arrow,dy=-v[p]*side*arrow;if(Math.hypot(dx,dy)<1)continue;const a=Math.atan2(dy,dx);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);for(const t of [-.55,.55]){ctx.moveTo(x+dx,y+dy);ctx.lineTo(x+dx-4*Math.cos(a+t),y+dy-4*Math.sin(a+t))}ctx.stroke()}
  ctx.restore();ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(pad,pad,side,side,6);ctx.stroke();
  ctx.font='600 12.5px Inter,system-ui,sans-serif';ctx.fillStyle='#b9b4ab';ctx.textAlign='center';ctx.fillText('N ↑',w/2,17);ctx.textAlign='right';ctx.fillText('1,000 km →',pad+side,h-8);
  if(key){const long=key.speed*side*arrow;ctx.strokeStyle=ARROW;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(pad,h-12);ctx.lineTo(pad+long,h-12);ctx.stroke();ctx.textAlign='left';ctx.fillText(key.speed+' m/s',pad+long+7,h-8)}
}

const SIZE=132,EDGE=.2,VERTEX=`attribute float value,edge;varying float vValue,vEdge;varying vec3 vN,vW;varying vec2 vAt;
void main(){vValue=value;vEdge=edge;vN=normal;vW=position;vAt=position.xz+.5;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const FRAGMENT=`varying float vValue,vEdge;varying vec3 vN,vW;varying vec2 vAt;
vec3 ramp(float a){vec3 z=vec3(${ZERO.join('.,')}.)/255.,c=(a<0.?vec3(${LOW.join('.,')}.):vec3(${HIGH.join('.,')}.))/255.;return pow(mix(z,c,min(1.,abs(a))),vec3(2.2));}
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(vec3(-.62,.62,.30)),c=ramp(vValue);
if(vEdge>.001){gl_FragColor=vec4(mix(c*.55+vec3(.006,.010,.018),vec3(.006,.008,.012),smoothstep(0.,1.,vEdge)),1.);}else{
float d=max(dot(N,L),0.),s=pow(max(dot(N,normalize(L+V)),0.),48.),rim=pow(1.-max(dot(N,V),0.),4.);
vec2 g=abs(fract(vAt*10.-.5)-.5)/max(fwidth(vAt*10.),vec2(1e-4));float line=1.-min(min(g.x,g.y),1.);
vec3 col=c*(.30+1.15*d)+vec3(.012,.02,.034)*d+vec3(.75,.85,1.)*s*.09+vec3(.16,.30,.48)*rim*.35;gl_FragColor=vec4(col+line*(.035+.08*d),1.);}
#include <colorspace_fragment>
}`;

/** A block of the field with its top drawn as a surface. Returns null where 3D is not available. */
export function createFieldSurface(host,{n,every=4,first=2,label='The same field as a 3D surface. Drag sideways or use the arrow keys to turn it.'}){
  const canvas=document.createElement('canvas');let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true})}catch{host.closest('.field-pair')?.classList.add('is-flat');return null}
  renderer.outputColorSpace=THREE.SRGBColorSpace;canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label);
  const north=document.createElement('span'),note=document.createElement('p');north.className='field-north';north.textContent='N';note.className='field-note';host.append(canvas,north,note);
  const M=SIZE,side=M+1,count=side*side+4*side*2,at=new Float32Array(count*3),normal=new Float32Array(count*3),value=new Float32Array(count),edge=new Float32Array(count),index=[];
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const a=j*side+i;index.push(a,a+side,a+1,a+1,a+side,a+side+1)}
  for(let k=0;k<4;k++)for(let i=0;i<M;i++){const a=side*side+k*side*2+i*2;index.push(a,a+1,a+2,a+2,a+1,a+3)}
  const geometry=new THREE.BufferGeometry();for(const [name,array,size] of [['position',at,3],['normal',normal,3],['value',value,1],['edge',edge,1]])geometry.setAttribute(name,new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage));geometry.setIndex(index);
  const block=new THREE.Mesh(geometry,new THREE.ShaderMaterial({vertexShader:VERTEX,fragmentShader:FRAGMENT,side:THREE.DoubleSide}));block.frustumCulled=false;
  const arrows=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:ARROW,side:THREE.DoubleSide}));arrows.frustumCulled=false;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,.1,20);scene.add(block,arrows);let view={yaw:-.5,pitch:.62};
  // periodic Catmull-Rom weights for every drawn row and column
  const steps=Array.from({length:side},(_,k)=>{const x=k/M*n-.5,i=Math.floor(x),t=x-i,q=t*t,c=q*t;return {i:[-1,0,1,2].map(d=>((i+d)%n+n)%n),w:[-.5*t+q-.5*c,1-2.5*q+1.5*c,.5*t+2*q-1.5*c,-.5*q+.5*c]}}),rows=new Float32Array(n*side),fine=new Float32Array(side*side);
  function smooth(values){for(let j=0;j<n;j++)for(let k=0;k<side;k++){const s=steps[k];rows[j*side+k]=s.w[0]*values[j*n+s.i[0]]+s.w[1]*values[j*n+s.i[1]]+s.w[2]*values[j*n+s.i[2]]+s.w[3]*values[j*n+s.i[3]]}for(let j=0;j<side;j++){const s=steps[j];for(let k=0;k<side;k++)fine[j*side+k]=s.w[0]*rows[s.i[0]*side+k]+s.w[1]*rows[s.i[1]*side+k]+s.w[2]*rows[s.i[2]*side+k]+s.w[3]*rows[s.i[3]*side+k]}}
  function render(){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;const ratio=Math.min(devicePixelRatio||1,1.75);if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
    camera.aspect=w/h;const far=2.36*Math.max(1,1.28/camera.aspect);camera.position.set(far*Math.sin(view.yaw)*Math.cos(view.pitch),far*Math.sin(view.pitch)-.06,far*Math.cos(view.yaw)*Math.cos(view.pitch));camera.lookAt(0,-.06,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
    const p=new THREE.Vector3(0,0,-.66).project(camera);north.style.transform=`translate(-50%,-50%) translate(${((p.x+1)*w/2).toFixed(1)}px,${((1-p.y)*h/2).toFixed(1)}px)`;
  }
  let queued=false;const later=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;render()})}};
  bindOrbit(canvas,{move:(dx,dy)=>{view=orbitStep(view,dx,dy,{minPitch:.18,maxPitch:1.4});later()},reset:()=>{view={yaw:-.5,pitch:.62};later()}});new ResizeObserver(later).observe(host);
  return {
    /** full: the value that gets the full color. tall: how high one unit of the field is drawn, as a part of the square's side. */
    paint({values,u,v,full,arrow,tall,note:words}){
      smooth(values);note.textContent=words||'';
      for(let j=0;j<side;j++)for(let i=0;i<side;i++){const k=j*side+i,l=fine[j*side+Math.max(0,i-1)],r=fine[j*side+Math.min(M,i+1)],s=fine[Math.max(0,j-1)*side+i],t=fine[Math.min(M,j+1)*side+i],nx=-(r-l)*tall*M/(i===0||i===M?1:2),nz=(t-s)*tall*M/(j===0||j===M?1:2),q=Math.hypot(nx,1,nz);at.set([i/M-.5,fine[k]*tall,.5-j/M],k*3);normal.set([nx/q,1/q,nz/q],k*3);value[k]=fine[k]/full}
      for(let k=0;k<4;k++)for(let i=0;i<side;i++){const from=k===0?i:k===1?M*side+i:k===2?i*side:i*side+M,a=side*side+k*side*2+i*2;for(const d of [0,1]){at.set([at[from*3],d?-EDGE:at[from*3+1],at[from*3+2]],(a+d)*3);normal.set(k===0?[0,0,1]:k===1?[0,0,-1]:k===2?[-1,0,0]:[1,0,0],(a+d)*3);value[a+d]=value[from];edge[a+d]=d?1:.002}}
      for(const name of ['position','normal','value','edge'])geometry.attributes[name].needsUpdate=true;
      const tri=[],height=(x,z)=>fine[Math.max(0,Math.min(M,Math.round((.5-z)*M)))*side+Math.max(0,Math.min(M,Math.round((x+.5)*M)))]*tall+.008,put=(...list)=>{for(const [x,z] of list)tri.push(x,height(x,z),z)};
      for(let j=first;j<n;j+=every)for(let i=first;i<n;i+=every){const p=j*n+i,x=(i+.5)/n-.5,z=.5-(j+.5)/n,dx=u[p]*arrow,dz=-v[p]*arrow,long=Math.hypot(dx,dz);if(long<.004)continue;const ux=dx/long,uz=dz/long,ex=x+dx,ez=z+dz,head=Math.min(.024,long*.7),bx=ex-ux*head,bz=ez-uz*head,a=.0022,b=.0095;if(Math.max(Math.abs(ex),Math.abs(ez))>.5)continue;put([x-uz*a,z+ux*a],[x+uz*a,z-ux*a],[bx+uz*a,bz-ux*a],[x-uz*a,z+ux*a],[bx+uz*a,bz-ux*a],[bx-uz*a,bz+ux*a],[bx-uz*b,bz+ux*b],[bx+uz*b,bz-ux*b],[ex,ez])}
      arrows.geometry.dispose();arrows.geometry=new THREE.BufferGeometry();arrows.geometry.setAttribute('position',new THREE.Float32BufferAttribute(tri,3));arrows.visible=tri.length>0;later();
    },
  };
}
