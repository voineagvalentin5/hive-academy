export const names=['Keys','Drums','Bass','Lead','Air']
export function compose(ctx,bpm,root,minor,steps){
 const sr=ctx.sampleRate,beat=60/bpm/4,n=Math.round(16*beat*sr),scale=minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]
 let seed=87
 return names.map((_,j)=>{
  const buf=ctx.createBuffer(1,n,sr),data=buf.getChannelData(0)
  steps[j].forEach((on,k)=>{
   if(!on)return
   const degree=[0,4,2,6,3,2,4,1][(k>>1)%8],f=130.8128*2**((root+scale[degree])/12)
   for(let i=0;i<Math.min(n,Math.round(sr*beat*[5,2,3,2,8][j]));i++){
    const t=i/sr,p=2*Math.PI*t*f,x=t/beat,env=Math.min(t*120,1)*Math.exp(-x*[1.3,4,2,3,.72][j]),noise=(seed=seed*16807%2147483647)/1073741824-1
    let v=j===0?.12*(Math.sin(p)+.5*Math.sin(2*p)):j===1?(k%4===0?.38*Math.sin(310*t+11*(1-Math.exp(-t*65))):.13*noise):j===2?.25*Math.sin(p/4):j===3?.12*Math.sin(4*p+.5*Math.sin(8*p)):.055*(Math.sin(2*p)+Math.sin(2.006*p))*Math.min(x,1)
    data[(Math.round(k*beat*sr)+i)%n]+=v*env
   }
  })
  return buf
 })
}
export function graph(ctx,tracks,offset,when){
 const master=ctx.createGain();master.gain.value=.65;master.connect(ctx.destination)
 const nodes=tracks.map(t=>{
  const src=ctx.createBufferSource(),gain=ctx.createGain(),p=ctx.createPanner(),meter=ctx.createAnalyser()
  gain.gain.value=t.mute||tracks.some(v=>v.solo)&&!t.solo?0:t.vol;meter.fftSize=128;p.panningModel='HRTF';p.rolloffFactor=.24;src.buffer=t.buf;src.loop=t.loop;src.connect(gain).connect(meter).connect(p).connect(master)
  if(offset<src.buffer.duration)src.start(when,offset)
  return {src,gain,p,meter,samples:new Float32Array(128)}
 })
 function update(){
  const solo=tracks.some(t=>t.solo)
  nodes.forEach(({gain,p},i)=>{
   let t=tracks[i];gain.gain.setTargetAtTime(t.mute||solo&&!t.solo?0:t.vol,ctx.currentTime,.008)
   p.setPosition(t.x*3,(.5-t.y)*2,-t.z*3.5)
  })
 }
 update()
 return {nodes,update,stop(){nodes.forEach(n=>{try{n.src.stop()}catch{}});master.disconnect()}}
}
export function wav(b){
 const n=b.numberOfChannels,len=b.length*n*2,a=new ArrayBuffer(44+len),d=new DataView(a),str=(i,s)=>[...s].forEach((c,j)=>d.setUint8(i+j,c.charCodeAt(0))),u=(i,v)=>d.setUint32(i,v,true)
 str(0,'RIFF');u(4,len+36);str(8,'WAVEfmt ');u(16,16);u(20,1+n*65536);u(24,b.sampleRate);u(28,b.sampleRate*n*2);u(32,n*2+16*65536);str(36,'data');u(40,len)
 let peak=1
 for(let j=0;j<n;j++){const x=b.getChannelData(j);for(let i=0;i<x.length;i++)peak=Math.max(peak,Math.abs(x[i]))}
 for(let j=0;j<n;j++){const x=b.getChannelData(j);for(let i=0;i<x.length;i++)d.setInt16(44+2*(i*n+j),Math.round(x[i]*32767/peak),true)}
 return new Blob([a],{type:'audio/wav'})
}