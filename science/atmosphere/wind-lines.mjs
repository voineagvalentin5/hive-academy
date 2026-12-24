// Streamlines drawn as fine ribbons. Where motion is allowed a bright head runs along each line, the way the air moves and at its
// relative speed, so the direction can be read without arrowheads. Display only: they are the streamlines of one frozen frame
// (streamline-field.mjs), not the tracks of parcels.
import {createClock} from '../lab-core/runtime.mjs';
import {handheld} from './globe-render-budget.mjs';
/** radians of the globe a head travels in one second where the wind has the speed given as `scale` */
export const HEAD_SPEED=.25;
export function createWindLines(THREE,{radius=1.02,width=handheld?.0092:.0068,order=5}={}){
 const uniforms={clock:{value:0},flowing:{value:0}};
 const material=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:'attribute vec4 line;attribute float pace;varying vec4 l;varying float p,rim;void main(){l=line;p=pace;vec4 m=modelViewMatrix*vec4(position,1.);rim=dot(normalize(normalMatrix*normalize(position)),normalize(-m.xyz));gl_Position=projectionMatrix*m;}',
  fragmentShader:`uniform float clock,flowing;varying vec4 l;varying float p,rim;void main(){
 float along=l.y/l.z,across=abs(l.x),behind=fract(clock/l.z+l.w-along);
 float ends=smoothstep(0.,.16,along)*smoothstep(1.,.86,along)*smoothstep(.03,.3,rim);
 float head=exp(-behind*5.)*smoothstep(0.,.025,behind);
 float light=mix(.78,.2+1.05*head,flowing)*(.55+.45*p);
 float core=1.-smoothstep(.2,.58,across),shade=1.-smoothstep(.4,1.,across);
 gl_FragColor=vec4(mix(vec3(.02,.04,.08),vec3(.97,.99,1.),core),ends*min(1.,max(core*light,shade*.45*light)));}`});
 const object=new THREE.Mesh(new THREE.BufferGeometry(),material);object.renderOrder=order;object.frustumCulled=false;
 /** traces: lists of {r, speed} from streamline-field.mjs. scale: the speed that counts as fast. Returns how many pieces were drawn. */
 function set(traces,scale){
  const position=[],line=[],pace=[],index=[];let pieces=0;
  traces.forEach((points,n)=>{if(points.length<3)return;const time=[0];
   for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];time.push(time[i-1]+Math.hypot(b.r[0]-a.r[0],b.r[1]-a.r[1],b.r[2]-a.r[2])/Math.max(.04,.5*(a.speed+b.speed)/scale))}
   const first=position.length/3,span=time.at(-1),phase=n*.6180339887%1;
   points.forEach(({r,speed},i)=>{const a=points[Math.max(0,i-1)].r,b=points[Math.min(points.length-1,i+1)].r,t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],s=[r[1]*t[2]-r[2]*t[1],r[2]*t[0]-r[0]*t[2],r[0]*t[1]-r[1]*t[0]],d=Math.hypot(...s)||1,q=Math.min(1,speed/scale),half=width*(.62+.38*q);
    for(const k of [-1,1]){const v=r.map((x,j)=>(x+k*half*s[j]/d)*radius);position.push(v[0],v[2],-v[1]);line.push(k,time[i],span,phase);pace.push(q)}
    if(i){const o=first+2*i;index.push(o-2,o-1,o,o-1,o+1,o);pieces++}});
  });
  object.geometry.dispose();const g=object.geometry=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('line',new THREE.Float32BufferAttribute(line,4));g.setAttribute('pace',new THREE.Float32BufferAttribute(pace,1));g.setIndex(index);
  return pieces;
 }
 return {object,set,advance(dt){uniforms.clock.value+=dt*HEAD_SPEED},flow(on){uniforms.flowing.value=on?1:0}};
}
/** Keeps the heads running while they can be seen: motion allowed, scene on the screen, page in front. Call the returned function after anything that hides or shows lines. */
export function runWindLines({host,lines,draw}){
 const still=matchMedia('(prefers-reduced-motion: reduce)');let seen=true;
 const clock=createClock({minInterval:1/34,maxStep:.1,enabled:()=>seen&&!still.matches&&lines.some(l=>l.object.visible&&l.object.geometry.index?.count),step:dt=>{for(const l of lines)l.advance(dt);draw()}});
 const sync=()=>{for(const l of lines)l.flow(!still.matches);clock.sync()};
 new IntersectionObserver(e=>{seen=e.at(-1).isIntersecting;clock.sync()}).observe(host);document.addEventListener('visibilitychange',()=>clock.sync());still.addEventListener('change',()=>{sync();draw()});sync();
 return sync;
}
