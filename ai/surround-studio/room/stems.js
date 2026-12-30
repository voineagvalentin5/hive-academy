// Read only the directory and each selected member. Never extract paths to disk.
const audio=/\.(wav|wave|mp3|m4a|aac|ogg|opus|flac|aif|aiff|webm)$/i
const crcTable=Uint32Array.from({length:256},(_,v)=>{
 for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0)
 return v
})
function check(ok){if(!ok)throw Error('Unreadable ZIP. Unzip in Files and choose the audio tracks together.')}
async function view(file,offset,n){
 check(offset>=0&&offset+n<=file.size)
 return new DataView(await file.slice(offset,offset+n).arrayBuffer())
}
async function archive(file){
 const size=Math.min(65557,file.size),tail=await view(file,file.size-size,size)
 let end=size-22
 while(end>=0&&(tail.getUint32(end,true)!==0x06054b50||end+22+tail.getUint16(end+20,true)!==size))end--
 check(end>=0&&!tail.getUint32(end+4,true))
 const count=tail.getUint16(end+10,true),bytes=tail.getUint32(end+12,true)
 check(count<=512&&bytes<=2000000)
 const dir=await view(file,tail.getUint32(end+16,true),bytes),out=[]
 for(let p=0,i=0;i<count;i++){
  check(p+46<=bytes&&dir.getUint32(p,true)===0x02014b50)
  const u=k=>dir.getUint16(p+k,true),w=k=>dir.getUint32(p+k,true)
  const flags=u(8),method=u(10),crc=w(16),packed=w(20),size=w(24),len=u(28),start=w(42)
  check(p+46+len<=bytes)
  const path=new TextDecoder().decode(new Uint8Array(dir.buffer,p+46,len))
  p+=46+len+u(30)+u(32)
  if(!audio.test(path)||/(^|[\\/])(__MACOSX|\.)/.test(path))continue
  out.push({name:path.split(/[\\/]/).pop(),path,size,async read(){
   check(!(flags&1)&&[0,8].includes(method)&&size<=280000000&&packed<=300000000)
   const h=await view(file,start,30)
   check(h.getUint32(0,true)===0x04034b50&&h.getUint16(8,true)===method)
   const off=start+30+h.getUint16(26,true)+h.getUint16(28,true)
   check(off+packed<=file.size)
   let stream=file.slice(off,off+packed).stream()
   if(method)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
   const reader=stream.getReader(),data=new Uint8Array(size)
   let n=0,sum=-1
   try{while(true){
    const {value,done}=await reader.read()
    if(done)break
    check(n+value.length<=size)
    data.set(value,n);n+=value.length
    for(let j=0;j<value.length;j++)sum=(sum>>>8)^crcTable[(sum^value[j])&255]
   }}finally{await reader.cancel().catch(()=>{})}
   check(n===size&&((sum^-1)>>>0)===crc)
   return data.buffer
  }})
 }
 return out
}
export async function collect(files){
 if(files.length>64)throw Error('Choose a single stem pack.')
 const rows=[]
 for(const f of files){
  if(/\.zip$/i.test(f.name))rows.push(...await archive(f))
  else if(audio.test(f.name)||f.type.startsWith('audio/'))rows.push({name:f.name,path:f.name,size:f.size,read:()=>f.arrayBuffer()})
  if(rows.length>100)throw Error('Choose a smaller pack.')
 }
 if(!rows.length)throw Error('No audio found. Choose WAV or MP3 stems.')
 return rows.sort((a,b)=>a.path.localeCompare(b.path,undefined,{numeric:true}))
}
export async function decodeStems(rows,ctx,progress){
 if(!rows.length||rows.length>12)throw Error('Select 1 to 12 tracks.')
 const buffers=[],labels=[]
 let bytes=0
 for(const row of rows){
  progress(buffers.length+1,rows.length)
  if(row.size>280000000)throw Error('File too large · '+row.name)
  let b
  try{b=await ctx.decodeAudioData(await row.read())}
  catch{throw Error('Cannot open '+row.name+'. Try an extracted WAV or MP3.')}
  bytes+=b.numberOfChannels*b.length*4
  if(b.numberOfChannels>2||b.duration>600||bytes>1600000000)throw Error('Use fewer stems or shorter mono/stereo files (10 min each, 1.6 GB decoded total).')
  buffers.push(b);labels.push(row.name.replace(/\.[^.]+$/,'').slice(-160))
 }
 return {buffers,labels}
}