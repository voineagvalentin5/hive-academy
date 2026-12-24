// Colors a quantity that a solver stores once per cell of the spherical mesh. For the picture the values are averaged to the
// corners of the triangles and blended between them; with `cells` every triangle shows its own stored value. Display only.
import {LOW_HIGH,TWO_SIDED,rampGLSL} from '../lab-core/ramp.mjs';
import {handheld} from './globe-render-budget.mjs';
export function createFieldMesh(THREE,mesh,{radius=1.012,order=2,sub=Math.max(2,Math.round((handheld?60:92)/Math.sqrt(mesh.cells.length)))}={}){
 const near=Array.from({length:mesh.vertices.length},()=>[]);mesh.cells.forEach((c,i)=>c.ids.forEach(v=>near[v].push(i)));
 const position=[],cell=[],weight=[],unit=(corners,w)=>{const r=[0,1,2].map(k=>corners.reduce((s,v,m)=>s+w[m]*v[k],0)),d=Math.hypot(...r);return r.map(x=>x/d)};
 mesh.cells.forEach((c,i)=>{const corners=c.ids.map(v=>mesh.vertices[v]),emit=(a,b)=>{const w=[1-(a+b)/sub,a/sub,b/sub],r=unit(corners,w);position.push(r[0],r[2],-r[1]);cell.push(i);weight.push(...w)};
  for(let a=0;a<sub;a++)for(let b=0;b<sub-a;b++){emit(a,b);emit(a+1,b);emit(a,b+1);if(a+b<sub-1){emit(a+1,b);emit(a+1,b+1);emit(a,b+1)}}});
 const g=new THREE.BufferGeometry(),values=new THREE.BufferAttribute(new Float32Array(cell.length),1);g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('value',values);
 const uniforms={two:{value:0},solid:{value:.9},cut:{value:2},open:{value:new THREE.Vector3(1,0,0)},glass:{value:0}}; // cut: how far along the direction `open` the layer is cut away; glass: how much of an empty layer still shows
 const surface=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,vertexShader:'attribute float value;varying float v,rim;varying vec3 r;void main(){v=value;r=position;vec4 m=modelViewMatrix*vec4(position,1.);rim=1.-abs(dot(normalize(normalMatrix*position),normalize(m.xyz)));gl_Position=projectionMatrix*m;}',fragmentShader:`uniform float two,cut,solid,glass;uniform vec3 open;varying float v,rim;varying vec3 r;
${rampGLSL('heat',LOW_HIGH)}
${rampGLSL('sided',TWO_SIDED)}
void main(){float away=dot(normalize(r),open);if(away>cut)discard;float s=min(1.,abs(v)),edge=1.-smoothstep(0.,.022,abs(away-cut));
vec3 c=two>.5?sided(.5+.5*sign(v)*(.55+.45*s)):heat(clamp(v,0.,1.));float a=solid*(two>.5?smoothstep(.01,.55,s):smoothstep(.02,.4,s)),g=glass*(.1+.5*rim*rim*rim);c=mix(c,vec3(.55,.74,.92),g/max(g+a,.001));a=max(a,g);
gl_FragColor=vec4(mix(c,vec3(.98,.79,.43),edge*.85),max(a,edge*.85));}`}));surface.scale.setScalar(radius);surface.renderOrder=order;
 const line=[];for(const e of mesh.edges)for(let j=0;j<4;j++)for(const t of [j/4,(j+1)/4]){const r=unit([mesh.vertices[e.a],mesh.vertices[e.b]],[1-t,t]);line.push(r[0],r[2],-r[1])}
 const wireGeometry=new THREE.BufferGeometry();wireGeometry.setAttribute('position',new THREE.Float32BufferAttribute(line,3));
 const wire=new THREE.LineSegments(wireGeometry,new THREE.LineBasicMaterial({color:0xe6d6ac,transparent:true,opacity:.3,depthWrite:false}));wire.scale.setScalar(radius+.003);wire.renderOrder=order+1;wire.visible=false;
 const object=new THREE.Group();object.add(surface,wire);
 /** field: one number per cell. scale: the value that gets the strongest color. two: the sign matters, so use two colors. */
 function set(field,{scale=1,two=false,cells=false}={}){const corner=near.map(ids=>ids.reduce((s,i)=>s+field[i],0)/ids.length);for(let k=0;k<cell.length;k++){const ids=mesh.cells[cell[k]].ids;values.array[k]=(cells?field[cell[k]]:weight[3*k]*corner[ids[0]]+weight[3*k+1]*corner[ids[1]]+weight[3*k+2]*corner[ids[2]])/scale}values.needsUpdate=true;uniforms.two.value=two?1:0;wire.visible=cells}
 return {object,surface,uniforms,set,dispose(){object.removeFromParent();g.dispose();surface.material.dispose();wireGeometry.dispose();wire.material.dispose()}};
}
