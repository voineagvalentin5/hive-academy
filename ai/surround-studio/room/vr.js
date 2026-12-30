import * as T from '/science/matter/optics/vendor/three-0.160.0/three.module.min.js'
export async function enter(session,tracks,ac,live,update,toggle){
 const r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),camera=new T.PerspectiveCamera(),ray=new T.Raycaster()
 r.xr.enabled=true;r.xr.setReferenceSpaceType('local')
 const box=new T.BoxGeometry(),orb=new T.SphereGeometry(.17,32,20)
 function mesh(g,color,x,y,z,lit=false){
  let m=new T.Mesh(g,lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color}))
  m.position.set(x,y,z);s.add(m);return m
 }
 function block(x,y,z,w,h,d,color,lit=false){let m=mesh(box,color,x,y,z,lit);m.scale.set(w,h,d);return m}
 const dark=0x1f2123,wood=0x805233,gold=0xffcd83,cyan=0x81f4ff
 s.background=new T.Color(dark);s.add(new T.HemisphereLight(0xffedd3,0x665544,1.7))
 let l=new T.PointLight(0xffcd88,14);l.position.set(0,1,-2);s.add(l)
 for(let i of [-1,1]){
  block(0,0,i*4,6,4,.1,dark);block(i*3,0,0,.1,4,8,dark)
  block(0,1.87*i,0,6,.1,8,wood)
  for(let j=-36;j<=36;j++)block(i*2.9,0,j*.11,.08,3.7,.064,wood)
  block(i*2.75,1.7,0,.04,.04,8,gold,true)
  block(i*1.1,-.22,-3,.32,.55,.3,dark)
  block(i*.5,-.22,-3,.93,.52,.1,0x153546)
  for(let j=0;j<16;j++)block(i*(.1+j*.05),-.28,-2.94,.02,.1+.16*Math.abs(Math.sin(j)),.01,cyan,true)
 }
 block(0,-.55,-3,3,.12,.95,wood)
 for(let i of [-1,1])block(i*1.3,-1.2,-3,.08,1.3,.85,dark)
 function tag(text,x,y,z){
  const a=document.createElement('canvas');a.width=512;a.height=100
  const c=a.getContext('2d');c.font='bold 44px system-ui';c.textAlign='center';c.fillStyle='#ffedc5';c.fillText(text,256,64,500)
  const m=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(a)}));m.position.set(x,y,z);m.scale.set(.84,.165,1);s.add(m);return m
 }
 const objects=tracks.map((t,i)=>{
  const m=mesh(orb,i%2?gold:cyan,0,0,0,true);m.material.transparent=true;m.material.opacity=.69
  const torus=mesh(new T.TorusGeometry(.23,.004,8,64),cyan,0,0,0,true);torus.rotation.x=1.36
  return {m,torus,label:tag(t.label,0,0,0)}
 })
 const transport=tag('▶ / Ⅱ',-.39,-.72,-1.5),exit=tag('Exit VR',.39,-.72,-1.5)
 const hits=[...objects.map(o=>o.m),transport,exit],tmp=new T.Vector3(),q=new T.Quaternion()
 function aim(ctrl){ctrl.getWorldQuaternion(q);ray.set(ctrl.getWorldPosition(tmp),new T.Vector3(0,0,-1).applyQuaternion(q));ray.camera=r.xr.getCamera().cameras[0]}
 const controllers=[0,1].map(i=>{
  const ctrl=r.xr.getController(i);s.add(ctrl)
  const beam=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-5)]),new T.LineBasicMaterial({color:cyan}));ctrl.add(beam)
  ctrl.addEventListener('selectstart',()=>{aim(ctrl);const hit=ray.intersectObjects(hits,false)[0];if(!hit)return
   if(hit.object===exit)return session.end()
   if(hit.object===transport)return toggle()
   ctrl.userData.hold=tracks[hits.indexOf(hit.object)];ctrl.userData.dist=hit.distance+.16
  })
  ctrl.addEventListener('selectend',()=>ctrl.userData.hold=null);return ctrl
 })
 const done=new Promise(resolve=>session.addEventListener('end',resolve,{once:true}))
 const listener=ac.listener
 function listen(v,f,u){listener.setPosition(v.x,v.y,v.z);listener.setOrientation(f.x,f.y,f.z,u.x,u.y,u.z)}
 try{
  await r.xr.setSession(session)
  r.setAnimationLoop(()=>{
   for(const ctrl of controllers){const t=ctrl.userData.hold;if(!t)continue;aim(ctrl);ray.ray.at(ctrl.userData.dist,tmp)
    t.x=T.MathUtils.clamp(tmp.x/3,-.88,.88);t.y=T.MathUtils.clamp(.5-tmp.y/2,.23,.62);t.z=T.MathUtils.clamp(-tmp.z/3.5,-1,1);update()
   }
   objects.forEach(({m,label,torus},i)=>{const t=tracks[i];m.position.set(t.x*3,(.5-t.y)*2,-t.z*3.5);label.position.copy(m.position);label.position.y+=.26;torus.position.copy(m.position);m.scale.setScalar(live()?1.05:1)})
   r.render(s,camera)
   const cam=r.xr.getCamera();cam.getWorldQuaternion(q);listen(cam.getWorldPosition(tmp),new T.Vector3(0,0,-1).applyQuaternion(q),new T.Vector3(0,1,0).applyQuaternion(q))
  })
  await done
 }finally{
  r.setAnimationLoop(null);listen(new T.Vector3(),new T.Vector3(0,0,-1),new T.Vector3(0,1,0))
  s.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});r.dispose()
 }
}