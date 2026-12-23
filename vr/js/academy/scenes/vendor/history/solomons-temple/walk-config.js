import * as T from "three";
// Walk mode for Solomon's Temple (lesson3d/walk.js), in the model's own metres and axes (model/solomon-temple-parts.json):
// y = 0 is the top of the platform the court stands on; the house faces east (+x). The model uses a cubit of 0.4445 m.
// Nothing here is new lesson text: names and facts come from the lesson's parts.js through sections.js.
export default {
  eye: 1.6,
  radius: 0.28,
  stepUp: 0.45,
  maxDrop: 2.0,
  speed: 1.6,
  far: 600,
  bounds: { x: [-63, 85], z: [-27, 99] }, // the platform: its edge is a drop of many metres, so a walker stays on top
  pads: [{ x: [-63.5, 85.5], z: [-27.5, 99.5], y: 0, kind: 'stone', color: '#cdbf9e' }], // the platform's paved top
  floors: /^(Court_floor|In_floor)$/,
  passable: /^(Ground|Court_floor|In_floor|House_porch|House_roof|House_porch_roof|House_chamber_roofs|House_windows|Court_beams|Platform_wall|Palace_roof_\d|Laver_\d+)$/,
  // the model draws the house's east wall closed: its doorway (an approximation of its place and size) lets a walker in
  doors: [{ x: [12.9, 15.7], z: [-1.3, 1.3], frame: { x: 15.14, x2: 13.31, span: [-1.3, 1.3], y: 0, h: 4.4 } }],
  objects: ['altar', 'sea', 'pillar:1', 'pillar:2', 'stand:1', 'stand:2', 'stand:3', 'stand:4', 'stand:5', 'stand:6', 'stand:7', 'stand:8', 'stand:9', 'stand:10',
    'item:2', 'item:3', 'item:4', 'item:5'],
  approach: 1.6,
  spots: {
    main: { label: 'The court', x: 37, z: -15, look: [19, 0] }, // in the court, inside its east gate, facing the altar and the house
    porch: { label: 'The porch', x: 22, z: 0, look: [0, 0] },
    ridge: { label: "Eastern overlook", x: 79, z: -12, look: [180, -12] },
    inside: { label: 'Inside the house', x: 12, z: 0, look: [-20, 0] },
  },
  start: 'main',
  region: () => null,
  environment,
  solid: {
    ambient: 1.38, sunPower: 3.05, fogNear: 0.11,
    sky: '#6e98cf', horizon: '#eee4d0', groundTint: '#9c8664', sun: [0.83, 0.65, 0.39], bounce: '#a08a66',
    parts: [
      [/^Ground$/, 'rock', '#a48f6c'],
      [/^Platform_wall$/, 'stone', '#c8bb9b'],
      [/^Court_floor$/, 'stone', '#d3c7aa'],
      [/^Court_(wall|gate)$/, 'stone', '#d9cfb6'],
      [/^Court_beams$/, 'wood', '#7a4e2c'],
      [/^House_(walls|porch|chambers)$/, 'stone', '#e0d6bd'],
      [/^House_windows$/, 'wood', '#5a3a22'],
      [/^House_(roof|porch_roof|chamber_roofs)$/, 'wood', '#7a4e2c'],
      [/^Pillar_/, 'metal', '#a06e3a'],
      [/^(Sea_|Stand_|Laver_|Altar_)/, 'metal', '#9c6a38'],
      [/^In_/, 'metal', '#d7a83f'],
      [/^Palace_roof_/, 'wood', '#6f4a2b'],
      [/^Palace_/, 'stone', '#d4c9ad'],
    ],
  },
};

// Scenic reconstruction only. Keep every added surface out of picking and navigation.
function environment({parts, renderer}) {
  const group = parts.find(p => p.solid).solid.parent;
  const sun = group.children.find(m => m.isDirectionalLight);
  sun.target.position.set(11,0,0);
  sun.position.add(sun.target.position);
  Object.assign(sun.shadow.camera,{left:-65,right:65,bottom:-53,top:53,near:1,far:205});
  sun.shadow.camera.updateProjectionMatrix();
  const size = Math.min(innerWidth < 650 ? 1024 : 2048, renderer.capabilities.maxTextureSize);
  sun.shadow.mapSize.set(size,size);
  sun.shadow.normalBias = .045;
  sun.shadow.bias = -.00028;
  sun.castShadow = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  for (const m of group.children) {
    if (!m.isMesh || m.material.isShaderMaterial) continue;
    const name = m.userData.part?.name || '';
    m.receiveShadow = true;
    m.castShadow = !!name && !/Ground|floor/.test(name);
    if (name === 'Court_floor' || (!name && m.geometry.type==='PlaneGeometry')) {
      const mat=m.material, original=mat.onBeforeCompile;
      mat.customProgramCacheKey=()=> 'courtyard-stone';
      mat.onBeforeCompile=sh=>{
        original(sh);
        sh.fragmentShader=sh.fragmentShader.replace('float n = fbm(w * uScale);',`
          float n = fbm(w * uScale);
          vec2 q=w.xz/vec2(1.04,.67);
          q.x+=.5*mod(floor(q.y),2.);
          vec2 edge=abs(fract(q)-.5);
          float grout=max(edge.x,edge.y);
          float aa=max(fwidth(grout),.002);
          float seam=smoothstep(.486-aa,.50+aa,grout)*(1.-smoothstep(.03,.18,aa));
          float toneBlock=hsh(vec3(floor(q),4.));
          return vec3((.63+.26*n+.21*toneBlock)*(1.-.52*seam));
        `);
      };
    }
    if (/^(Sea_|Stand_|Laver_|Altar_|Pillar_|In_)/.test(name)) {
      const finish=new T.MeshPhongMaterial({color:m.material.color,specular:0xffcd8a,shininess:26,side:T.DoubleSide});
      finish.onBeforeCompile=m.material.onBeforeCompile;
      finish.customProgramCacheKey=()=> 'temple-bronze';
      m.material=finish;
    }
  }
  const dome=group.children.find(m=>m.material?.isShaderMaterial);
  dome.material.uniforms.lightDir={value:sun.position.clone().sub(sun.target.position).normalize()};
  dome.material.fragmentShader=`
    uniform vec3 lightDir;
    varying vec3 vD;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.54);}
    float noise2d(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 d=normalize(vD);
      float a=max(0.,dot(d,lightDir));
      vec3 c=mix(vec3(.96,.89,.76),vec3(.16,.41,.68),pow(max(d.y,0.),.42));
      vec2 p=d.xz/max(.08,d.y)*vec2(1.3,2.6);
      float n=noise2d(p)*.55+noise2d(p*2.3)*.27+noise2d(p*5.)*.12+noise2d(p*11.)*.06;
      c=mix(c,vec3(1.,.98,.91),smoothstep(.56,.82,n)*smoothstep(.08,.38,d.y)*.84);
      c+=vec3(1.,.84,.58)*(.24*pow(a,16.)+.6*pow(a,480.));
      gl_FragColor=vec4(c,1.);
    }`;
  // Continuous skirt outside the existing 500 m terrain. Heights are illustrative.
  const geo=new T.PlaneGeometry(1,1,256,44), pos=geo.attributes.position, rgb=[];
  for(let i=0;i<pos.count;i++){
    const a=(i%257)*Math.PI/128, t=Math.floor(i/257)/44, r=133+325*t;
    const x=r*Math.cos(a), z=r*Math.sin(a);
    const h=-48+Math.min(1,t*3.4)*(55+8*Math.sin(a*5+t*6)+6*Math.cos(a*13-t*9)+3*Math.sin(a*27+t*8)+2*Math.cos(x*.23+z*.07)+13*Math.cos(a));
    pos.setXYZ(i,x,h,z);
    rgb.push(...new T.Color(0x747444).lerp(new T.Color(0xc2a57c),.51+.25*Math.sin(x*.09)*Math.cos(z*.06)+.19*Math.cos(z*.15+x*.13)).toArray());
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  const hills=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  hills.material.onBeforeCompile=sh=>{
    sh.vertexShader="varying vec3 hill;\n"+sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n hill=position;");
    sh.fragmentShader="varying vec3 hill;\n"+sh.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      float strata=sin(hill.y*3.+sin(hill.z*.12)+sin(hill.x*.25));
      float grit=fract(sin(dot(floor(hill*1.5),vec3(41.1,62.2,18.2)))*3761.4);
      diffuseColor.rgb*=.93+.23*grit+.08*strata;
      diffuseColor.rgb+=vec3(.045,.042,.036);
    `);
  };
  hills.raycast=()=>{};
  group.add(hills);
  groves(group, geo, parts.find(p => p.name==="Ground")?.geom);
}

// Scatter foliage on terrain vertices, outside the playable court. Two draw calls.
function groves(group, ridge, ground) {
  let seed=701;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const trees=[];
  for(const surface of [ridge,ground]){
    if(!surface) continue;
    const a=surface.attributes.position;
    for(let i=0;i<a.count && trees.length<1500;i++){
      const x=a.getX(i), z=a.getZ(i), y=a.getY(i);
      if(surface===ridge && (Math.hypot(x,z)<164 || random()>.32)) continue;
      if(surface===ground && (Math.abs(x)<95 && Math.abs(z)<110 || random()>.14)) continue;
      if(Math.sin(x*.07)+Math.cos(z*.06)+random()<.5) continue;
      trees.push([x,y,z,2.5+random()*3.2]);
    }
  }
  const wood=new T.InstancedMesh(new T.CylinderGeometry(.15,.28,1,5),new T.MeshLambertMaterial({color:0x544431}),trees.length);
  const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial({flatShading:true}),trees.length*4);
  const obj=new T.Object3D();
  trees.forEach(([x,y,z,h],i)=>{
    obj.rotation.set(0,0,0);
    obj.position.set(x,y+h*.22,z);
    obj.scale.set(1,h,1);
    obj.updateMatrix();
    wood.setMatrixAt(i,obj.matrix);
    for(let j=0;j<4;j++){
      obj.position.set(x+Math.sin(j*2)*h*.26,y+h*(.6+random()*.28),z+Math.cos(j*2)*h*.26);
      obj.rotation.y=random()*6;
      obj.scale.set(.39,.27+random()*.12,.37).multiplyScalar(h);
      obj.updateMatrix();
      leaves.setMatrixAt(i*4+j,obj.matrix);
      leaves.setColorAt(i*4+j,new T.Color(0x35412b).lerp(new T.Color(0x929056),random()));
    }
  });
  wood.raycast=leaves.raycast=()=>{};
  group.add(wood,leaves);
}
