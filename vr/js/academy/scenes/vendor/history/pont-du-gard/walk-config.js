import * as T from "three";
// Walk mode for the Pont du Gard (lesson3d/walk.js; the Science aqueduct lesson uses the same world), in the model's own metres
// and axes (model/pdg-parts.json): x along the bridge from its north end, y up from low water, z toward the downstream face.
// A walker can stand on the river banks, on the ledge on top of the lowest tier and inside the water channel at the top.
// Nothing here is new lesson text.
export default {
  eye: 1.6,
  radius: 0.28,
  stepUp: 0.6,
  maxDrop: 2.5,
  minLevel: 0.5,
  minFloorY: -0.2,   // the riverbed under the low-water line is not walked on
  speed: 1.6,
  far: 700,
  bounds: { x: [-85, 245], z: [-18.5, 13.5] },
  floors: /^(Ground|T\d_ledge|T1_A\d+_core|Channel)$/,
  ghosts: [{ re: /^T3_/, above: 46 }], // the top tier's blocks hold the channel: inside it, only the channel's own walls stop a walker
  passable: /^(Ground|Water)$/,
  objects: [],
  approach: 2,
  spots: {
    main: { label: 'River bank', x: 65, z: 13, look: [35, -3] },    // the gravel bank downstream of the bridge, looking along it
    ledge: { label: 'Ledge on the lowest tier', y: 22.5, x: 70, z: -0.45, look: [140, -0.45] }, // on the ledge on top of the lowest tier
    channel: { label: 'Water channel', y: 46.7, x: 60, z: -3.18, look: [200, -3.18] }, // inside the water channel at the top
  },
  start: 'main',
  region: () => null,
  environment,
  solid: {
    ambient: 1.52, sunPower: 3.15, fogNear: .11,
    sky: '#6c95cf', horizon: '#ece3cf', groundTint: '#6d7148', sun: [-0.48, 0.69, 0.85], bounce: '#7d7a52',
    parts: [
      [/^Ground$/, 'grass', '#b19f77'],
      [/^Water$/, 'water', '#4f7f8f'],
      [/^/, 'stone', '#d6bb91'],
    ],
  },
};
function environment({parts, renderer}) {
  const group = parts.find(p => p.solid).solid.parent;
  const sun = group.children.find(m => m.isDirectionalLight);
  sun.target.position.set(67,12,0);
  sun.position.multiplyScalar(1.4).add(sun.target.position);
  Object.assign(sun.shadow.camera,{left:-127,right:127,bottom:-84,top:84,near:1,far:270});
  sun.shadow.camera.updateProjectionMatrix();
  const size = Math.min(innerWidth < 650 ? 1024 : 2048, renderer.capabilities.maxTextureSize);
  sun.shadow.mapSize.set(size,size);
  sun.shadow.normalBias = .105;
  sun.shadow.bias = -.00065;
  sun.castShadow = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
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
  // Match the collision opening where the masonry cores span the modeled channel.
  renderer.localClippingEnabled=true;
  const cut=[new T.Plane(new T.Vector3(0,-1,0),46.57),new T.Plane(new T.Vector3(0,0,-1),-3.78),new T.Plane(new T.Vector3(0,0,1),2.58)];
  let upper;
  for(const part of parts){
    if(!part.solid)continue;
    if(/^T3_/.test(part.name)){
      if(!upper){const m=part.solid.material;upper=m.clone();upper.onBeforeCompile=m.onBeforeCompile;upper.customProgramCacheKey=m.customProgramCacheKey;upper.clippingPlanes=cut;upper.clipIntersection=true;upper.clipShadows=true;}
      part.solid.material=upper;
    }
    part.solid.receiveShadow=true;
    part.solid.castShadow=!/^(Ground|Water)$/.test(part.name);
  }
  // Extend the source mesh at both banks. Outside the lesson boundary the landscape
  // is illustrative, with no effect on the aqueduct measurements or collision mesh.
  const ground=parts.find(p=>p.name==='Ground');
  const bankMat=ground.solid.material;
  const compile=bankMat.onBeforeCompile;
  bankMat.customProgramCacheKey=()=> 'gard-gravel';
  bankMat.onBeforeCompile=sh=>{
    compile(sh);
    sh.fragmentShader=sh.fragmentShader.replace('diffuseColor.rgb *= pat(vWp);',`
      vec2 g=vWp.xz*18.;
      float seed=hsh(vec3(floor(g),1.));
      float pebble=1.-smoothstep(.26,.51,length(fract(g)-.5));
      float fade=1.-smoothstep(.22,1.,length(fwidth(g)));
      float stone=.72+.5*fbm(vWp*1.3)+fade*(seed-.5)*pebble*.62;
      vec3 tone=mix(vec3(.65,.67,.6),vec3(1.),smoothstep(0.,1.4,vWp.y));
      diffuseColor.rgb*=stone*tone*mix(vec3(1.),vec3(.53,.67,.42),smoothstep(2.6,7.,vWp.y));
    `);
  };
  const pos=ground.geom.attributes.position;
  const stock=parts.find(p=>p.name==='Water').solid;
  stock.visible=false;
  const water=new T.Mesh(new T.PlaneGeometry(360,960).rotateX(-Math.PI/2),
    new T.MeshPhongMaterial({color:0x236558,specular:0xffedca,shininess:75}));
  water.position.set(78,0,0);
  water.receiveShadow=true;
  water.raycast=()=>{};
  group.add(water);
  const clock={value:0},reduce=matchMedia('(prefers-reduced-motion: reduce)');
  water.onBeforeRender=()=>{clock.value=reduce.matches?0:performance.now()*.001};
  water.material.onBeforeCompile=shader=>{
    shader.uniforms.riverTime=clock;
    shader.vertexShader='varying vec3 river;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n river=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 river; uniform float riverTime;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 q=river.xz;
        q.y-=riverTime*.48;
        float w=sin(q.x*2.1+q.y*4.3+sin(q.x*3.2+riverTime));
        float b=sin(q.y*13.1-q.x*2.7+2.*w+sin(q.y*6.));
        float k=sin(q.x*9.+q.y*23.+b+riverTime);
        float decay=1./(1.+.025*length(vViewPosition));
        vec3 wn=normalize(vec3((w*.07+k*.048)*decay,1.,(.11*b+.08*k)*decay));
        normal=normalize(mat3(viewMatrix)*wn);
        float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.49,.54),grazing*.78);
        diffuseColor.rgb*=.95+.12*w*decay;
      `);
  };
  let seed=312;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const trees=[],rocks=[];
  for(let i=0;i<230;i++)rocks.push([54+rand()*3,.12+rand()*.30,rand()*13]);
  for(const edge of [-19,14]){
    const row=[];
    for(let i=0;i<pos.count;i++)if(Math.abs(pos.getZ(i)-edge)<.01)row.push([pos.getX(i),pos.getY(i)]);
    row.sort((a,b)=>a[0]-b[0]);
    const vertices=[],colors=[],faces=[],N=row.length;
    for(let j=0;j<=112;j++)for(let i=0;i<N;i++){
      const [u,h]=row[i],d=j*4,z=edge+Math.sign(edge)*d;
      const fade=Math.min(1,d/65), bend=fade*(16*Math.sin(z*.027)+.21*d);
      const x=u+bend*Math.exp(-(((u-36)/125)**2));
      const valley=Math.min(1,Math.abs(u-36)/100);
      const y=h+fade*(valley*(13+7*Math.sin(x*.12+z*.053)+5*Math.sin(z*.16)+rand()*2)
        +Math.max(0,d-295)*.48+1.05*Math.sin(x*.21+z*.12));
      vertices.push(x,y,z);
      colors.push(...new T.Color(0xb8a581).lerp(new T.Color(0x516039),Math.max(0,Math.min(1,(y-2)*.09+rand()*.31))).toArray());
      const n=j*N+i;
      if(i&&j)faces.push(n-N-1,n-N,n,n,n-1,n-N-1);
      if(j>0&&y>.45&&d<335&&rand()<(y>4?.32:.12))trees.push([x,y,z,2+rand()*5]);
      if(j&&y>-.6&&y<4&&rand()<.55)rocks.push([x,y,z]);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(faces);g.computeVertexNormals();
    const bank=new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
    bank.receiveShadow=true;bank.raycast=()=>{};group.add(bank);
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
      obj.position.set(x+Math.sin(j*2)*h*.26,y+h*(.6+rand()*.28),z+Math.cos(j*2)*h*.26);
      obj.rotation.y=rand()*6;
      obj.scale.set(.39,.27+rand()*.12,.37).multiplyScalar(h);
      obj.updateMatrix();
      leaves.setMatrixAt(i*4+j,obj.matrix);
      leaves.setColorAt(i*4+j,new T.Color(0x35412b).lerp(new T.Color(0x929056),rand()));
    }
  });
  wood.raycast=leaves.raycast=()=>{};
  group.add(wood,leaves);
  leaves.castShadow=wood.castShadow=true;
  const gravel=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({color:0xb6a78c}),rocks.length);
  rocks.forEach(([x,y,z],i)=>{
    obj.position.set(x,y-.23,z);
    obj.scale.set(.4+rand()*1.5,.4+rand()*.8,.5+rand());
    obj.rotation.y=rand()*6;obj.updateMatrix();gravel.setMatrixAt(i,obj.matrix);
  });
  gravel.receiveShadow=gravel.castShadow=true;
  gravel.raycast=()=>{};group.add(gravel);
}
