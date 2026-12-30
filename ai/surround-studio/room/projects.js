// One JSON header, followed by planar Float32 PCM. No executable content.
const types=['Tracks','Split','Loop']
export function encode({tracks,...settings}){
 const data=[]
 const parts=tracks.map(({buf,label,x,y,z,vol,mute,solo})=>{
  for(let i=0;i<buf.numberOfChannels;i++)data.push(new Blob([buf.getChannelData(i)]))
  return {label,x,y,z,vol,mute:!!mute,solo:!!solo,rate:buf.sampleRate,n:buf.length,ch:buf.numberOfChannels}
 })
 const header=new TextEncoder().encode(JSON.stringify({...settings,parts,format:'surround-1'}))
 const size=new DataView(new ArrayBuffer(4));size.setUint32(0,header.length,true)
 return new Blob([size,header,...data],{type:'application/octet-stream'})
}
export async function decode(file,ctx){
 const check=v=>{if(!v)throw Error('Invalid or incomplete Studio project.')}
 const range=(n,min,max)=>Number.isFinite(n)&&min<=n&&n<=max
 check(file&&file.size>=4&&file.size<=1600100000)
 const len=new DataView(await file.slice(0,4).arrayBuffer()).getUint32(0,true)
 check(len>0&&len<65536)
 let offset=4+len
 const p=JSON.parse(await file.slice(4,offset).text())
 check(p.format==='surround-1'&&types.includes(p.kind)&&Number.isInteger(p.bpm)&&range(p.bpm,40,240)&&Number.isInteger(p.root)&&range(p.root,0,11)&&[0,1,false,true].includes(p.minor))
 check(Array.isArray(p.steps)&&p.steps.length===5&&p.steps.every(row=>Array.isArray(row)&&row.length===16&&row.every(v=>v===1||v===0)))
 check(Array.isArray(p.parts)&&range(p.parts.length,1,12))
 let total=offset
 for(const t of p.parts){
  check(typeof t.label==='string'&&t.label.length<=512&&range(t.x,-1,1)&&range(t.z,-1,1)&&range(t.y,0,1)&&range(t.vol,0,1.5)&&typeof t.solo==='boolean'&&typeof t.mute==='boolean')
  check([1,2].includes(t.ch)&&[44100,48000].includes(t.rate)&&Number.isInteger(t.n)&&range(t.n,1,t.rate*600))
  total+=t.n*t.ch*4
 }
 check(total===file.size)
 const buffers=[]
 for(const t of p.parts){
  const b=ctx.createBuffer(t.ch,t.n,t.rate)
  for(let i=0;i<t.ch;i++){
   const bytes=t.n*4, samples=new Float32Array(await file.slice(offset,offset+bytes).arrayBuffer())
   for(let j=0;j<samples.length;j++)check(Number.isFinite(samples[j])&&Math.abs(samples[j])<=16)
   b.copyToChannel(samples,i);offset+=bytes
  }
  buffers.push(b)
 }
 return {...p,buffers}
}
export function library(mode,id,record){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('codex-surround-projects',1)
  request.onupgradeneeded=()=>{request.result.createObjectStore('index');request.result.createObjectStore('audio')}
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   const db=request.result,tx=db.transaction(['index','audio'],['list','open'].includes(mode)?'readonly':'readwrite')
   const index=tx.objectStore('index'),audio=tx.objectStore('audio')
   let result
   tx.oncomplete=()=>resolve(result?.result)
   tx.onabort=()=>reject(tx.error||Error('Storage unavailable'))
   try{
    if(mode==='list')result=index.getAll()
    if(mode==='open')result=audio.get(id)
    if(mode==='save'){const {file,...meta}=record;index.add(meta,id);audio.add(file,id)}
    if(mode==='remove'){index.delete(id);audio.delete(id)}
   }catch(e){tx.abort();reject(e)}finally{db.close()}
  }
 })
}