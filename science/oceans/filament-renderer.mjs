import * as THREE from 'three';
// CFD-style screen-space filament. Width in CSS pixels, independent of orbital zoom.
// The centerline remains the original integrated velocity-field path.
export function filamentMesh(paths,ll,R,colorFor,{width=1.15,opacity=1}={}){
 const pos=[],prev=[],next=[],side=[],arc=[],shade=[],fade=[],indices=[];
 for(const path of paths){
  if(path.length<2)continue;const points=path.map(q=>ll(q.lat,q.lon,R+.014)),start=pos.length/3;
  let distance=0;for(let i=0;i<points.length;i++){
   const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];if(i)distance+=p.distanceTo(a);
   const c=colorFor(path[i].speed),f=Math.min(1,i/4,(points.length-1-i)/4);
   for(const k of [-1,1]){pos.push(p.x,p.y,p.z);prev.push(a.x,a.y,a.z);next.push(b.x,b.y,b.z);side.push(k);arc.push(distance);shade.push(c.r,c.g,c.b);fade.push(f)}
   if(i<points.length-1){const a=start+2*i,b=a+2;indices.push(a,a+1,b,a+1,b+1,b)}
  }
 }
 const geo=new THREE.BufferGeometry();
 for(const [key,arr,size] of [['position',pos,3],['previous',prev,3],['following',next,3],['edge',side,1],['arc',arc,1],['shade',shade,3],['fade',fade,1]])geo.setAttribute(key,new THREE.Float32BufferAttribute(arr,size));
 geo.setIndex(indices);
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
 uniforms:{viewport:{value:new THREE.Vector2(800,600)},width:{value:width},opacity:{value:opacity},phase:{value:0},motion:{value:0}},
 vertexShader:`
 attribute vec3 previous,following,shade;attribute float edge,arc,fade;
 uniform vec2 viewport;uniform float width;
 varying float vEdge,vArc,vFade;varying vec3 vColor;
 void main(){
 vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.),a=projectionMatrix*modelViewMatrix*vec4(previous,1.),b=projectionMatrix*modelViewMatrix*vec4(following,1.);
 vec2 d=(b.xy/max(b.w,0.0001)-a.xy/max(a.w,0.0001))*viewport;
 vec2 normal=length(d)>0.00001?normalize(vec2(-d.y,d.x)):vec2(0.,1.);
 p.xy+=normal*edge*(width+1.0)*p.w/viewport;
 gl_Position=p;vEdge=edge;vArc=arc;vFade=fade;vColor=shade;
 }`,
 fragmentShader:`
 uniform float width,phase,motion,opacity;varying float vEdge,vArc,vFade;varying vec3 vColor;
 void main(){
 float feather=1.0/(width+1.0);float coverage=1.-smoothstep(1.-feather,1.,abs(vEdge));
 float streak=pow(0.5+0.5*cos(145.*vArc-phase),10.);
 float light=mix(.82,.53+.47*streak,motion);
 gl_FragColor=vec4(mix(vColor,vec3(.83,.94,1.),.20+.25*streak*motion),coverage*vFade*light*opacity);
 #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=3;
 mesh.onBeforeRender=(renderer)=>{const s=renderer.getSize(new THREE.Vector2());mat.uniforms.viewport.value.copy(s)};
 return mesh;
}
