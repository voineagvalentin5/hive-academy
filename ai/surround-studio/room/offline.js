const cacheName='surround-room-1'
const core=['./','./index.html','./studio.js','./projects.js','./audio.js','./space.js','./walk.js','./split.js','./vr.js','./room.webp','./app.webmanifest','./studio-192.png','./studio-512.png','/science/matter/optics/vendor/three-0.160.0/three.module.min.js']
const paths=new Set(core.map(x=>new URL(x,self.location).pathname))
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(core)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('surround-room-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 const req=e.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==location.origin||!paths.has(url.pathname))return
 const net=fetch(req).then(async res=>{
  if(!res.ok)throw Error('Unavailable')
  const clone=res.clone()
  caches.open(cacheName).then(c=>c.put(url.pathname,clone)).catch(()=>{})
  return res
 })
 e.respondWith((async()=>{
  const hit=await (await caches.open(cacheName)).match(url.pathname)
  if(!hit)return net
  return Promise.race([net.catch(()=>hit),new Promise(ok=>setTimeout(()=>ok(hit),1800))])
 })())
}