// The picture behind the air and sea lab: a block of sea with a block of air on top of it, seen through its cut sides.
// The model decides which way the arrows point, how long they are, how much mist and cloud there is and how rough the
// water looks. The shapes themselves are drawings: the model has one air layer and one water layer and no waves.
import { createClock, clamp } from '../lab-core/runtime.mjs';

const BOX = `const vec3 LO=vec3(-1.5,-1.05,-1.25),HI=vec3(1.5,2.1,1.25);`;
const FRAGMENT = (steps) => `
varying vec3 vAt;uniform vec3 uEye,uSun;uniform float uTime,uRough,uDamp,uCloud,uWarm;${BOX}
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(1.,0.);return mix(mix(mix(h31(i),h31(i+e.xyy),f.x),mix(h31(i+e.yxy),h31(i+e.xxy),f.x),f.y),mix(mix(h31(i+e.yyx),h31(i+e.xyx),f.x),mix(h31(i+e.yxx),h31(i+e.xxx),f.x),f.y),f.z);}
float lumps(vec3 p){return n3(p)*.55+n3(p*2.1+4.)*.28+n3(p*4.4+9.)*.17;}
float sea(vec2 p){float t=uTime;return uRough*(.46*sin(p.x*3.6+p.y*.8-t*1.5)+.27*sin(p.x*5.9-p.y*3.1-t*2.0+1.3)+.18*sin(p.x*8.3+p.y*6.2-t*2.6+.4)+.12*sin(p.x*14.-p.y*9.-t*3.4)+.08*sin(p.x*21.+p.y*17.-t*4.3));}
vec3 seaUp(vec2 p){const vec2 e=vec2(.012,0.);return normalize(vec3(sea(p-e)-sea(p+e),.024,sea(p-e.yx)-sea(p+e.yx)));}
vec3 room(vec3 d){float s=max(dot(d,uSun),0.);return mix(vec3(.060,.105,.150),vec3(.32,.50,.66),pow(clamp(d.y,0.,1.),.8))+vec3(1.,.84,.62)*(pow(s,320.)*7.+pow(s,14.)*.42);}
vec3 water(vec3 p){float d=clamp(-p.y/1.05,0.,1.);vec3 c=mix(mix(vec3(.040,.300,.430),vec3(.050,.390,.400),uWarm),mix(vec3(.002,.030,.085),vec3(.003,.050,.090),uWarm),pow(d,.62));
vec2 q=p.xz-uSun.xz/uSun.y*p.y;float net=n3(vec3(q*4.2,uTime*.35))+.5*n3(vec3(q*9.,uTime*.5+3.));net=pow(1.-abs(net-.75)/.75,9.);return c+vec3(.13,.36,.40)*net*exp(-d*2.2);}
vec3 through(vec3 p,vec3 d){vec3 inv=1./d,far=max((LO-p)*inv,(HI-p)*inv);float end=min(far.x,min(far.y,far.z));return water(p+d*end*.06)*.46+water(p+d*end*.34)*.30+water(p+d*end*.72)*.24;}
float cloud(vec3 p){float y=(p.y-1.10)/.72;if(uCloud<.004||y<=0.||y>=1.)return 0.;vec3 q=vec3(p.x/1.34,(p.y-1.36)/.44,p.z/1.10);float body=1.-dot(q,q);return clamp((body*.62+(lumps(p*2.7+vec3(-uTime*.05,0.,0.))-.5)*1.85-.42+uCloud*.62)*4.2,0.,1.)*smoothstep(0.,.16,y);}
void main(){
vec3 d=normalize(vAt-uEye),inv=1./d,a=(LO-uEye)*inv,b=(HI-uEye)*inv,n0=min(a,b),f0=max(a,b);float t=max(0.,max(n0.x,max(n0.y,n0.z))),end=min(f0.x,min(f0.y,f0.z));if(end<=t)discard;
vec3 C=vec3(0.),p=uEye+d*t;float A=0.;
if(p.y<sea(p.xz)){ // a cut side of the water
vec3 side=n0.x>max(n0.y,n0.z)?vec3(-sign(d.x),0.,0.):n0.z>n0.y?vec3(0.,0.,-sign(d.z)):vec3(0.,-1.,0.);float F=.03+.97*pow(1.-max(dot(side,-d),0.),5.),line=sea(p.xz)-p.y;
C=through(p,refract(d,side,.75));C*=.80+.34*max(dot(side,normalize(vec3(uSun.x,.2,uSun.z))),0.);C=mix(C,room(reflect(d,side))*.6,F*.55);C+=vec3(.42,.78,.84)*exp(-line*46.)*.62;A=1.;
}else{
float gap=(end-t)/float(${steps});t+=gap*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
for(int i=0;i<${steps};i++){if(t>end||A>.985)break;p=uEye+d*t;float lift=p.y-sea(p.xz);
if(lift<0.){float u=t-gap,v=t;for(int k=0;k<6;k++){float m=.5*(u+v);vec3 q=uEye+d*m;if(q.y<sea(q.xz))v=m;else u=m;}p=uEye+d*v;vec3 N=seaUp(p.xz);if(dot(N,-d)<.03)N=normalize(N-d*(.03-dot(N,-d)));
float F=.02+.98*pow(1.-max(dot(N,-d),0.),5.);vec3 c=mix(through(p,refract(d,N,.75)),room(reflect(d,N)),F);vec3 H=normalize(uSun-d);c+=vec3(1.,.86,.64)*pow(max(dot(N,H),0.),420.)*2.6;
float shade=0.;if(uCloud>.004)for(int k=0;k<4;k++)shade+=cloud(p+uSun*(1.2+float(k)*.16)/uSun.y);c*=1.-.42*min(1.,shade*.5);
vec3 e=min(p-LO,HI-p);c+=vec3(.42,.78,.84)*exp(-min(e.x,e.z)*46.)*.34;C+=(1.-A)*c;A=1.;break;}
float k=cloud(p);if(k>.003){float o=1.-exp(-k*gap*11.),tau=0.,s=.045;for(int j=0;j<4;j++){tau+=cloud(p+uSun*s)*s;s*=1.9;}float lit=.40*exp(-tau*12.)+.26*exp(-tau*3.)+.03;C+=(1.-A)*o*(vec3(1.05,.95,.82)*lit+vec3(.17,.25,.36)*(.34+.55*(p.y-1.1)));A+=(1.-A)*o;}
float mist=uDamp*(.055*exp(-lift*1.5)+.35*exp(-lift*13.)*(.45+.9*n3(vec3(p.xz*3.2-vec2(uTime*.22,0.),lift*7.-uTime*.35))))*gap;C+=(1.-A)*mist*vec3(.62,.76,.86);A+=(1.-A)*mist;t+=gap;}
}
if(A<.002)discard;vec3 c=C/A;gl_FragColor=vec4(c*1.12/(1.+c*.12),A);
#include <colorspace_fragment>
gl_FragColor.rgb*=A;}`;

/** set() takes the model's numbers; turn(yaw, pitch) turns the block. Labels are the four elements { air, sea, heat, vapor }. */
export function createAirSeaScene(THREE, canvas, host, labels, { small = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60), block = new THREE.Group(); scene.add(block);
  const sun = new THREE.Vector3(0.52, 0.78, 0.34).normalize(), time = { value: 4 };
  const u = { uTime: time, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uRough: { value: 0.04 }, uDamp: { value: 0.5 }, uCloud: { value: 0 }, uWarm: { value: 0.5 } };
  const glass = { transparent: true, depthWrite: false, depthTest: false };

  // light on the table around the block
  const table = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.ShaderMaterial({ ...glass, blending: THREE.AdditiveBlending, uniforms: { uTime: time },
    vertexShader: 'varying vec2 vQ;void main(){vQ=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vQ;void main(){vec2 e=max(abs(vQ)-vec2(1.5,1.25),0.);float d=length(e),r=length(vQ);float glow=.34*exp(-d*2.4)*step(.0001,d)+.05*exp(-r*r*.12)*(1.-.8*exp(-d*3.));gl_FragColor=vec4(.10,.66,.76,glow*smoothstep(5.4,3.,r));}' }));
  table.rotation.x = -Math.PI / 2; table.position.y = -1.06; table.renderOrder = 0; block.add(table);

  const body = new THREE.Mesh(new THREE.BoxGeometry(3, 3.15, 2.5).translate(0, 0.525, 0), new THREE.ShaderMaterial({ ...glass, premultipliedAlpha: true, side: THREE.BackSide, uniforms: u, vertexShader: 'varying vec3 vAt;void main(){vAt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: FRAGMENT(small ? 34 : 46) }));
  body.renderOrder = 1; block.add(body);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3, 2.1, 2.5).translate(0, 1.05, 0)), new THREE.LineBasicMaterial({ color: 0xcfe3f2, transparent: true, opacity: 0.2, depthTest: false })); edges.renderOrder = 2; block.add(edges);

  // thin streaks carried along by the wind
  const streaks = small ? 16 : 26, streak = new THREE.InstancedBufferGeometry(); streak.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); streak.setIndex([0, 1, 2, 0, 2, 3]);
  streak.setAttribute('one', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: streaks }, (_, i) => [(i * 0.618) % 1, 0.1 + 0.85 * ((i * 0.37) % 1) ** 1.4, -1.1 + 2.2 * ((i * 0.733) % 1), 0.6 + 0.8 * ((i * 0.271) % 1)]).flat()), 4));
  const wind = { uTime: time, uTravel: { value: 0 }, uWind: { value: 0.4 } };
  const blow = new THREE.Mesh(streak, new THREE.ShaderMaterial({ ...glass, blending: THREE.AdditiveBlending, uniforms: wind,
    vertexShader: 'attribute vec4 one;uniform float uTravel,uWind;varying vec2 vQ;varying float vA;void main(){float x=fract(one.x+uTravel*one.w*.34),l=(.10+.55*uWind)*one.w;vQ=vec2(position.x,position.y);vA=smoothstep(0.,.16,x)*smoothstep(1.,.80,x)*(.10+.42*uWind);vec4 v=modelViewMatrix*vec4(mix(-1.45,1.45-l,x)+position.x*l,one.y+.03*sin(x*9.+one.z*4.),one.z,1.);v.y+=position.y*.0065;gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying vec2 vQ;varying float vA;void main(){gl_FragColor=vec4(.86,.94,1.,vA*vQ.x*vQ.x*(1.-vQ.y*vQ.y));\n#include <colorspace_fragment>\n}' })); blow.frustumCulled = false; blow.renderOrder = 3; block.add(blow);

  // heat and vapor: small lights that cross the surface, and one arrow each for the total
  const flows = [{ color: [1, 0.33, 0.05], x: -0.72, seed: 1 }, { color: [0.03, 0.60, 0.92], x: 0.72, seed: 5 }].map(({ color, x, seed }) => {
    const count = small ? 46 : 84, at = new Float32Array(count * 3); for (let i = 0; i < count; i++) at.set([-1.35 + 2.7 * ((i * 0.618 + seed * 0.13) % 1), (i * 0.377 + seed * 0.29) % 1, -1.1 + 2.2 * ((i * 0.791 + seed * 0.41) % 1)], i * 3);
    const uniforms = { uTime: time, uColor: { value: new THREE.Color(...color) }, uSize: { value: 600 }, uFlow: { value: 0 }, uMove: { value: 0 }, uLength: { value: 1 } }, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    const dots = new THREE.Points(g, new THREE.ShaderMaterial({ ...glass, blending: THREE.AdditiveBlending, uniforms, vertexShader: 'uniform float uTime,uSize,uFlow,uMove;varying float vA;void main(){float own=fract(position.x*7.31+position.z*3.17),h=fract(position.y+uMove*(.7+.6*own));vA=smoothstep(0.,.10,h)*smoothstep(1.,.45,h)*step(fract(own*5.7),abs(uFlow)*1.15);vec3 p=vec3(position.x+.06*sin(uTime*.9+own*40.),.03+h*1.25,position.z+.06*cos(uTime*.7+own*23.));vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(uSize*.088/-v.z,3.,20.);gl_Position=projectionMatrix*v;}',
      fragmentShader: 'uniform vec3 uColor;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uColor,smoothstep(1.,.15,r)*vA);\n#include <colorspace_fragment>\n}' })); dots.frustumCulled = false; dots.renderOrder = 4; block.add(dots);
    const arrow = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({ ...glass, uniforms, side: THREE.DoubleSide, vertexShader: 'varying vec2 vQ;uniform float uLength;void main(){vQ=vec2(position.x,position.y*uLength);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vQ;uniform vec3 uColor;uniform float uLength,uTime;void main(){float y=vQ.y,x=abs(vQ.x),head=uLength-.20,w=.012;float shaft=smoothstep(.040+w,.040-w,x)*smoothstep(head+.02,head,y),tip=smoothstep(w,-w,x-(uLength-y)*.72)*smoothstep(head-w,head+w,y),fade=smoothstep(0.,.45,y/uLength);float run=.72+.28*smoothstep(.35,.5,abs(fract((y+x*.9)*3.4-uTime*.8)-.5));float a=max(shaft*run*(.25+.75*fade),tip);float glow=exp(-pow(max(x-.05,0.)/.055,2.))*.16*fade*smoothstep(uLength,uLength-.1,y);a=max(a,glow);if(a<.01)discard;gl_FragColor=vec4(uColor*(1.+.25*tip),a);\n#include <colorspace_fragment>\n}' }));
    arrow.position.x = x; arrow.renderOrder = 5; block.add(arrow); return { uniforms, arrow, x };
  });

  let yaw = 0.55, pitch = 0.18, target = null, now = null, seen = true; const still = matchMedia('(prefers-reduced-motion: reduce)');
  const at = new THREE.Vector3(), put = (el, x, y, z, turned) => { if (!el) return; at.set(x, y, z); if (turned) block.localToWorld(at); at.project(camera); el.style.transform = `translate(-50%,-50%) translate(${((at.x * 0.5 + 0.5) * host.clientWidth).toFixed(1)}px,${((0.5 - at.y * 0.5) * host.clientHeight).toFixed(1)}px)`; };
  function render() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h || !now) return;
    if (Math.abs(canvas.width - Math.floor(w * renderer.getPixelRatio())) > 1 || Math.abs(canvas.height - Math.floor(h * renderer.getPixelRatio())) > 1) renderer.setSize(w, h, false);
    camera.aspect = w / h; const far = Math.max(9.6, 9.0 / Math.min(1.2, camera.aspect)); camera.position.set(0, 0.62 + far * 0.16, far); camera.lookAt(0, 0.56, 0); camera.updateProjectionMatrix();
    block.rotation.set(pitch, yaw, 0); block.updateMatrixWorld(true);
    u.uEye.value.copy(block.worldToLocal(at.copy(camera.position))); u.uSun.value.copy(sun).applyQuaternion(block.quaternion.clone().invert());
    u.uRough.value = 0.012 + 0.0045 * now.wind; u.uDamp.value = clamp(now.humidity, 0, 1) ** 3; u.uCloud.value = now.liquid > 1e-5 ? clamp(0.28 + 0.30 * Math.sqrt(now.liquid), 0, 1) : 0; u.uWarm.value = clamp((now.sea - 275) / 35, 0, 1); wind.uWind.value = now.wind / 20;
    [now.heat, now.vapor].forEach((flux, i) => {
      const { uniforms, arrow, x } = flows[i], size = clamp(Math.abs(flux) / 300, 0, 1), length = 0.40 + 0.80 * size; uniforms.uFlow.value = size; uniforms.uLength.value = length; uniforms.uSize.value = renderer.domElement.height;
      arrow.visible = Math.abs(flux) > 0.5; arrow.scale.set(1, flux < 0 ? -length : length, 1); arrow.position.y = flux < 0 ? 0.08 + length : 0.08; arrow.rotation.set(0, -yaw, 0);
      const el = i ? labels.vapor : labels.heat; if (el) el.hidden = !arrow.visible; at.set(0, 0, 0); put(el, x, 0.08 + length + 0.24, 0, true);
    });
    put(labels.air, 0, 2.36, 0, true); put(labels.sea, 0, -0.60, 1.5, false); renderer.render(scene, camera);
  }
  function advance(dt) {
    time.value += dt; wind.uTravel.value += dt * (0.05 + now.wind / 9) * (now.wind > 0 ? 1 : 0); flows.forEach(({ uniforms }, i) => { uniforms.uMove.value += dt * 0.34 * Math.sign(i ? now.vapor : now.heat); });
    const ease = 1 - Math.exp(-dt * 7); for (const k in target) now[k] += (target[k] - now[k]) * ease; render();
  }
  const clock = createClock({ step: advance, enabled: () => seen && !still.matches && now !== null, minInterval: 1 / 34, maxStep: 0.1 });
  new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; clock.sync(); }).observe(host); new ResizeObserver(render).observe(host); document.addEventListener('visibilitychange', () => clock.sync()); still.addEventListener('change', () => { if (target) now = { ...target }; clock.sync(); render(); });
  return {
    renderer,
    set(next, jump = false) { target = next; const first = now === null; if (first || jump || still.matches) now = { ...next }; render(); if (first) clock.sync(); },
    turn(y, p) { yaw = y; pitch = p; render(); },
  };
}
