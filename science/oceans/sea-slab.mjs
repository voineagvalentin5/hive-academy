// The picture behind the waves and currents lab: the 4 km stretch of sea, cut out as a long block.
// Wave height and wavelength along the block, both rows of arrows and the raised or lowered mean surface come from
// the model. The light, the ripples and how fast the waves run are drawings, and heights are exaggerated.
import { createClock, clamp } from '../lab-core/runtime.mjs';
import { WATER } from '../lab-core/water.mjs';

const LENGTH = 8, WIDTH = 1.5, DEEP = 1, LIFT = 0.13;
const FRAGMENT = (steps) => `
varying vec3 vAt;uniform vec3 uEye,uSun;uniform float uTime,uWarm,uDeep;uniform sampler2D uWave;
const vec3 LO=vec3(-${LENGTH / 2}.,-${DEEP}.,-${WIDTH / 2}),HI=vec3(${LENGTH / 2}.,${LIFT},${WIDTH / 2});
${WATER}
vec3 along(float x){float s=clamp((x-LO.x)/(HI.x-LO.x),0.,1.)*float(textureSize(uWave,0).x)-.5;int i=int(floor(s)),n=textureSize(uWave,0).x;return mix(texelFetch(uWave,ivec2(clamp(i,0,n-1),0),0).xyz,texelFetch(uWave,ivec2(clamp(i+1,0,n-1),0),0).xyz,fract(s));}
float sea(vec2 p){vec3 w=along(p.x);float q=w.y+.35*sin(p.y*3.1+p.x*1.7)+.2*sin(p.y*7.-p.x*2.3);return w.z+w.x*(cos(q)+.22*cos(2.*q));}
vec3 seaUp(vec2 p){const vec2 e=vec2(.008,0.);vec2 r=vec2(n3(vec3(p*24.+e.xy*9.,uTime*.8))-.5,n3(vec3(p*24.+9.,uTime*.8))-.5)*.16;return normalize(vec3((sea(p-e)-sea(p+e))/.016+r.x,1.,(sea(p-e.yx)-sea(p+e.yx))/.016+r.y));}
void main(){
vec3 d=normalize(vAt-uEye),inv=1./d,a=(LO-uEye)*inv,b=(HI-uEye)*inv,n0=min(a,b),f0=max(a,b);float t=max(0.,max(n0.x,max(n0.y,n0.z))),end=min(f0.x,min(f0.y,f0.z));if(end<=t)discard;
vec3 p=uEye+d*t,c;
if(p.y<sea(p.xz)){vec3 side=n0.x>max(n0.y,n0.z)?vec3(-sign(d.x),0.,0.):n0.z>n0.y?vec3(0.,0.,-sign(d.z)):vec3(0.,1.,0.);float F=.03+.97*pow(1.-max(dot(side,-d),0.),5.),line=sea(p.xz)-p.y;
c=through(p,refract(d,side,.75));c*=.72+.40*max(dot(side,normalize(vec3(uSun.x,.2,uSun.z))),0.);c=mix(c,room(reflect(d,side))*.6,F*.5);c+=vec3(.42,.78,.84)*exp(-line*60.)*.5;}
else{float low=d.y<0.?(-${LIFT}-uEye.y)/d.y:end;end=min(end,max(t,low));float gap=(end-t)/float(${steps}),u=t,v=-1.;for(int i=1;i<=${steps};i++){float m=t+gap*float(i);vec3 q=uEye+d*m;if(q.y<sea(q.xz)){v=m;break;}u=m;}
if(v<0.)discard;for(int k=0;k<6;k++){float m=.5*(u+v);vec3 q=uEye+d*m;if(q.y<sea(q.xz))v=m;else u=m;}p=uEye+d*v;vec3 N=seaUp(p.xz);if(dot(N,-d)<.03)N=normalize(N-d*(.03-dot(N,-d)));
float F=.02+.98*pow(1.-max(dot(N,-d),0.),5.);c=mix(through(p,refract(d,N,.75))*(.72+.5*max(dot(N,uSun),0.)),room(reflect(d,N)),F);c+=vec3(1.,.86,.64)*pow(max(dot(N,normalize(uSun-d)),0.),260.)*1.5;}
gl_FragColor=vec4(c*1.12/(1.+c*.12),1.);
#include <colorspace_fragment>
}`;

/** set({ height, wavelength, surface, current, push, depth }): arrays along the block, in meters, m/s and N/m². tags: { current, push, west, east } elements. */
export function createSeaSlab(THREE, canvas, host, tags, { small = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80), block = new THREE.Group(); scene.add(block);
  const N = 128, data = new Float32Array(N * 4), wave = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat, THREE.FloatType), sun = new THREE.Vector3(-0.42, 0.72, 0.52).normalize(), time = { value: 3 };
  const u = { uTime: time, uWave: { value: wave }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uWarm: { value: 0.35 }, uDeep: { value: 1 } }, over = { transparent: true, depthTest: false, depthWrite: false };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH + 5, WIDTH + 5).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...over, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vQ;void main(){vQ=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vQ;void main(){vec2 e=max(abs(vQ.xz)-vec2(${LENGTH / 2}.,${WIDTH / 2}),0.);float d=length(e);gl_FragColor=vec4(.10,.66,.76,.32*exp(-d*2.3)*step(.0001,d)*smoothstep(2.4,1.4,d));}` })); glow.position.y = -DEEP; block.add(glow);
  const body = new THREE.Mesh(new THREE.BoxGeometry(LENGTH, DEEP + LIFT, WIDTH).translate(0, (LIFT - DEEP) / 2, 0), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 vAt;void main(){vAt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: FRAGMENT(small ? 30 : 44) })); body.renderOrder = 1; block.add(body);
  // two rows of arrows on the cut front: where the current goes, and which way the waves push
  const COUNT = 9, row = (color, y, wide) => {
    const g = new THREE.InstancedBufferGeometry(), size = new Float32Array(COUNT * 2); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < COUNT; i++) size[i * 2] = -LENGTH / 2 + LENGTH * (i + 0.5) / COUNT; const one = new THREE.InstancedBufferAttribute(size, 2); g.setAttribute('one', one);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...over, side: THREE.DoubleSide, uniforms: { uTime: time, uColor: { value: new THREE.Color(color) } }, vertexShader: `attribute vec2 one;varying vec2 vQ;varying float vL;void main(){vL=abs(one.y);vQ=vec2(position.x*(vL+.04),position.y*.13);gl_Position=projectionMatrix*modelViewMatrix*vec4(one.x+sign(one.y)*(vQ.x-vL*.5),${y.toFixed(3)}+vQ.y,${(WIDTH / 2 + 0.004).toFixed(3)},1.);}`,
      fragmentShader: `varying vec2 vQ;varying float vL;uniform vec3 uColor;uniform float uTime;void main(){float x=vQ.x,y=abs(vQ.y),h=min(.15,vL*.6),head=vL-h,w=.007;float shaft=smoothstep(${wide}+w,${wide}-w,y)*smoothstep(head+.01,head,x)*(.30+.70*smoothstep(0.,.5,x/max(vL,.01))),tip=smoothstep(w,-w,y-(vL-x)*.62)*smoothstep(head-w,head+w,x);float a=max(shaft,tip);if(a<.01||vL<.03)discard;gl_FragColor=vec4(uColor,a);\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; m.renderOrder = 3; block.add(m); return { m, one, size };
  };
  const current = row('#ffb347', -0.62, '.030'), push = row('#f3f6f8', -0.28, '.018');
  const upright = host.clientWidth < host.clientHeight * 1.35, HOME = upright ? { yaw: 0.98, pitch: 0.44 } : { yaw: 0.34, pitch: 0.30 }; let view = { ...HOME }, state = null, seen = true, run = 0; const still = matchMedia('(prefers-reduced-motion: reduce)'), at = new THREE.Vector3();
  const put = (el, x, y, z) => { if (!el) return; at.set(x, y, z); block.localToWorld(at); at.project(camera); el.style.transform = `translate(-50%,-50%) translate(${((at.x * 0.5 + 0.5) * host.clientWidth).toFixed(1)}px,${((0.5 - at.y * 0.5) * host.clientHeight).toFixed(1)}px)`; };
  const pin = (el, x, y) => { if (el) el.style.transform = `translate(-50%,-50%) translate(${(x * host.clientWidth).toFixed(1)}px,${(y * host.clientHeight).toFixed(1)}px)`; };
  function fill() {
    const { height, wavelength, surface, depth } = state, tall = DEEP / depth; let phase = -run;
    for (let i = 0; i < N; i++) { data[i * 4] = height[i] / 2 * tall; data[i * 4 + 1] = phase; data[i * 4 + 2] = surface[i] * tall; phase += 2 * Math.PI / wavelength[i] * 4000 / N; }
    wave.needsUpdate = true;
  }
  function render() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h || !state) return; const r = renderer.getPixelRatio(); if (Math.abs(canvas.width - Math.floor(w * r)) > 1 || Math.abs(canvas.height - Math.floor(h * r)) > 1) renderer.setSize(w, h, false);
    camera.aspect = w / h; const far = upright ? 15.5 / camera.aspect ** 0.7 : Math.max(9.2, 21.6 / camera.aspect); camera.position.set(0, 0, far); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); block.rotation.set(view.pitch, view.yaw, 0); block.position.set(upright ? 0.55 : 0.30, upright ? 0.42 : 0.30, 0); block.updateMatrixWorld(true);
    u.uEye.value.copy(block.worldToLocal(at.copy(camera.position))); u.uSun.value.copy(sun).applyQuaternion(block.quaternion.clone().invert());
    if (upright) { pin(tags.push, 0.29, 0.13); pin(tags.current, 0.70, 0.90); } else { put(tags.current, -LENGTH * 0.1, -1.36, WIDTH / 2); put(tags.push, LENGTH * 0.06, 0.62, -WIDTH / 2); } put(tags.west, -LENGTH / 2, 0.32, -WIDTH / 2); put(tags.east, LENGTH / 2, 0.32, -WIDTH / 2); renderer.render(scene, camera);
  }
  const clock = createClock({ step: (dt) => { time.value += dt; run += dt * 2.2; if (state) fill(); render(); }, enabled: () => seen && !still.matches && state !== null, minInterval: 1 / 34, maxStep: 0.1 });
  new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; clock.sync(); }).observe(host); new ResizeObserver(render).observe(host); document.addEventListener('visibilitychange', () => clock.sync()); still.addEventListener('change', () => clock.sync());
  return {
    set(next) { const first = !state; state = next; fill(); for (let i = 0; i < COUNT; i++) { const j = Math.floor((i + 0.5) / COUNT * next.current.length); current.size[i * 2 + 1] = clamp(next.current[j] * 1.62, -0.86, 0.86); push.size[i * 2 + 1] = clamp(next.push[j] * 0.13, -0.86, 0.86); } current.one.needsUpdate = push.one.needsUpdate = true; render(); if (first) clock.sync(); },
    move(dx, dy) { view = { yaw: clamp(view.yaw + dx * 0.006, -1.05, 1.05), pitch: clamp(view.pitch + dy * 0.005, 0.12, 0.85) }; render(); }, reset() { view = { ...HOME }; render(); },
  };
}
