export const rate=44100
export type Track=AudioBuffer|null
export async function decode(file:File){
  if(file.size>100*1024*1024)throw Error('100 MB max')
  const b=await new OfflineAudioContext(2,1,rate).decodeAudioData(await file.arrayBuffer())
  if(b.duration>360||b.numberOfChannels>2)throw Error('6 min max · mono/stereo')
  return b
}
export function channel(b:AudioBuffer,c:number){return b.getChannelData(c%b.numberOfChannels)}
export function stems(source:AudioBuffer,parts:Float32Array[]){
  const pair=[0,1].map(()=>new AudioBuffer({sampleRate:rate,length:parts[0].length,numberOfChannels:2}))
  parts.forEach((v,c)=>{
    const a=channel(source,c), music=channel(pair[0],c)
    channel(pair[1],c).set(v)
    for(let i=0;i<v.length;i++)music[i]=a[i]-v[i]
  })
  return pair
}
const gain=(db:number)=>10**(db/20)
function levels(b:AudioBuffer){
  let peak=0,sum=0
  for(let c=0;c<b.numberOfChannels;c++){
    const a=channel(b,c)
    for(let i=0;i<a.length;i++){peak=Math.max(peak,Math.abs(a[i]));sum+=a[i]**2}
  }
  return {peak,rms:Math.sqrt(sum/(b.length*b.numberOfChannels))}
}
export async function mix(tracks:Track[],faders:number[],preset:number){
  const wet=preset>=0
  const ctx=new OfflineAudioContext(2,Math.max(...tracks.map(t=>t?.length||0))+(wet?Math.round(rate*.03):0),rate)
  const bus=ctx.createGain()
  function eq(input:AudioNode,type:BiquadFilterType,hz:number,db=0){
    const n=ctx.createBiquadFilter()
    n.type=type;n.frequency.value=hz;n.gain.value=db;n.Q.value=.8
    return input.connect(n)
  }
  function compress(input:AudioNode,threshold:number,ratio:number,attack:number){
    const n=ctx.createDynamicsCompressor()
    n.threshold.value=threshold;n.ratio.value=ratio;n.knee.value=10;n.attack.value=attack;n.release.value=.14
    return input.connect(n)
  }
  tracks.forEach((b,i)=>{
    if(!b)return
    const src=ctx.createBufferSource();src.buffer=b
    const level=ctx.createGain()
    const target=i===1?[-19,-16,-18][preset]:-21
    const trim=wet?Math.min(8,gain(target)/Math.max(levels(b).rms,.00001)):1
    level.gain.value=trim*(faders[i]<=-48?0:gain(faders[i]))
    let node:AudioNode=src.connect(level)
    if(wet&&i===1){
      node=eq(node,'highpass',[75,92,65][preset])
      node=eq(node,'peaking',270,[-2,-3,1][preset])
      node=eq(node,'peaking',3200,[1.6,3,1][preset])
      node=compress(node,-22,[2.5,4,2][preset],.005)
    }else if(wet){
      const delay=ctx.createDelay();delay.delayTime.value=.006
      node=node.connect(delay)
    }
    node.connect(bus);src.start()
  })
  let out:AudioNode=bus
  if(wet){
    out=eq(out,'lowshelf',130,[0,2,1.5][preset])
    out=eq(out,'highshelf',7800,[1.5,2,-1][preset])
    out=compress(out,-17,[1.6,2.6,1.8][preset],[.022,.012,.03][preset])
  }
  out.connect(ctx.destination)
  const b=await ctx.startRendering()
  const result=new AudioBuffer({sampleRate:rate,length:Math.max(...tracks.map(t=>t?.length||0)),numberOfChannels:2})
  const {rms,peak}=levels(b)
  const scale=wet?Math.min(8,gain([-15,-12,-16][preset])/Math.max(.00001,rms)):1/Math.max(1,peak)
  for(let c=0;c<2;c++){
    const src=channel(b,c),dst=channel(result,c)
    for(let i=0;i<dst.length;i++){
      const x=src[i+(wet?Math.round(rate*.006)*2:0)]*scale
      dst[i]=wet&&Math.abs(x)>.72?Math.sign(x)*(.72+.17*Math.tanh((Math.abs(x)-.72)/.17)):x
    }
  }
  return result
}
export function save(b:AudioBuffer,name:string){
  const v=new DataView(new ArrayBuffer(44+b.length*6))
  function tag(i:number,s:string){for(const ch of s)v.setUint8(i++,ch.charCodeAt(0))}
  tag(0,'RIFF');tag(8,'WAVEfmt ');tag(36,'data')
  for(const [i,n] of [[4,v.byteLength-8],[16,16],[24,rate],[28,rate*6],[40,v.byteLength-44]])v.setUint32(i,n,true)
  for(const [i,n] of [[20,1],[22,2],[32,6],[34,24]])v.setUint16(i,n,true)
  const scale=8388607/Math.max(1,levels(b).peak)
  for(let c=0;c<2;c++){
    const a=channel(b,c)
    for(let i=0,j=44+c*3;i<a.length;i++,j+=6){
      const x=Math.round(a[i]*scale)
      v.setUint8(j,x);v.setUint8(j+1,x>>8);v.setUint8(j+2,x>>16)
    }
  }
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([v],{type:'audio/wav'}))
  link.download=name+'.wav';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
