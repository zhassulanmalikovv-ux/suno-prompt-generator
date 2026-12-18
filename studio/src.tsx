import React,{useState,useRef,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {decode,rate,channel,save,stems,mix,Track} from './audio'
declare const WORKER_SOURCE:string
const presets=['Clean Studio','Rap Punch','Warm Vocal']
function Wave({b}:{b:Track}){
 const el=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const ctx=el.current!.getContext('2d')!
  ctx.clearRect(0,0,1200,110)
  if(!b)return
  const a=channel(b,0)
  ctx.fillStyle=getComputedStyle(el.current!).color
  for(let x=0;x<1200;x+=3){
   let h=1
   for(let i=Math.floor(x*a.length/1200);i<(x+3)*a.length/1200;i++)h=Math.max(h,Math.abs(a[i])*55)
   ctx.fillRect(x,55-h,2,h*2)
  }
 },[b])
 return <canvas width="1200" height="110" ref={el}/>
}
type Props={lang:string,light:boolean}
function App({lang,light}:Props){
 const t=(k:string,r:string,e:string)=>lang==='kk'?k:lang==='ru'?r:e
 const [tracks,set]=useState<Track[]>([null,null]),[original,orig]=useState<Track>(null)
 const [vol,V]=useState([0,0]),[result,R]=useState<Track>(null),[preset,P]=useState(-1)
 const [busy,B]=useState(''),[error,E]=useState(''),[preview,Q]=useState(false)
 const [pos,T]=useState(0),[playing,S]=useState(false),[ab,A]=useState(false)
 const worker=useRef<Worker|null>(null),model=useRef<HTMLInputElement>(null)
 const ctx=useRef<AudioContext|null>(null),player=useRef<AudioBufferSourceNode|null>(null),start=useRef(0)
 const [elapsed,seconds]=useState(0)
 const running=!!worker.current
 useEffect(()=>{
  if(!running){seconds(0);return}
  const now=Date.now()
  const id=setInterval(()=>seconds(Math.floor((Date.now()-now)/1000)),1000)
  return ()=>clearInterval(id)
 },[running])
 const duration=Math.max(...tracks.map(x=>x?.duration||0))
 const raw=original||tracks[0]||tracks[1]
 const current=ab?raw:result||(tracks.every(Boolean)?null:raw)
 const names=[t('Музыка','Музыка','Music'),t('Вокал','Вокал','Vocal')]
 function stop(at=0){
  if(player.current){player.current.onended=null;player.current.stop();player.current.disconnect();player.current=null}
  S(false);T(at)
 }
 useEffect(()=>()=>{
  worker.current?.terminate();player.current?.stop();ctx.current?.close()
 },[])
 useEffect(()=>{
  if(!playing)return
  const id=setInterval(()=>T(ctx.current!.currentTime-start.current),60)
  return ()=>clearInterval(id)
 },[playing])
 async function play(b:Track,at=0){
  if(!b)return
  stop(at)
  const c=ctx.current??=new AudioContext()
  const n=player.current=c.createBufferSource()
  try{
   await c.resume()
   if(player.current!==n)return
   n.buffer=b;n.connect(c.destination);n.onended=()=>stop()
   if(at>=b.duration)at=0
   start.current=c.currentTime-at;n.start(0,at);S(true)
  }catch(e){E(String(e))}
 }
 async function render(pair:Track[],f:number[],p:number){
  stop();B('Mix…');E('')
  try{const b=await mix(pair,f,p);set(pair);V(f);P(p);R(b);A(false)}
  catch(e){E(String(e))}finally{B('')}
 }
 async function load(file:File,index:number){
  stop();B('Decode…');E('')
  try{
   const b=await decode(file)
   const pair=index<0?[b,null]:tracks.map((x,i)=>i===index?b:x)
   orig(index<0?b:null);Q(false);set(pair);V([0,0]);P(-1);R(null);A(false)
   if(pair.every(Boolean))await render(pair,[0,0],-1)
  }catch(e){E(String(e))}finally{B('')}
 }
 function cancel(){worker.current?.terminate();worker.current=null;B('')}
 function split(short:boolean){
  if(!original)return
  stop();B('Demucs…');E('')
  try{
   const url=URL.createObjectURL(new Blob([WORKER_SOURCE],{type:'text/javascript'}))
   const w=worker.current=new Worker(url,{type:'module'})
   URL.revokeObjectURL(url)
   w.onerror=e=>{E(e.message||'Worker error');cancel()}
   w.onmessage=({data:d})=>{
    if(d.error){E(d.error);cancel()}
    else if(d.parts){
     cancel();const pair=stems(original,d.parts);Q(short);render(pair,[0,0],-1)
    }else B('Demucs · '+d.name+(d.percent?' '+d.percent+'%':'…'))
   }
   const channels=[0,1].map(i=>channel(original,i).slice(0,short?rate*5:original.length))
   w.postMessage({channels,local:model.current?.files?.[0]},channels.map(x=>x.buffer))
  }catch(e){E(String(e));cancel()}
 }
 function upload(i:number,text:string){
  return <label className="upload">＋ {text}<input aria-label={text} type="file" accept="audio/*" onChange={e=>{
   const f=e.target.files?.[0];if(f)load(f,i);e.target.value=''
  }}/></label>
 }
 const clock=(v:number)=>Math.floor(v/60)+':'+(v%60).toFixed(1).padStart(4,'0')
 return <div className={'daw '+(light?'light':'')}>
  <header><div><small>LOCAL AUDIO  /  01</small><h1>Music Studio</h1></div>
   <span>44.1 kHz　•　24-bit WAV</span></header>
  <p>{t('Аудио осы құрылғыда өңделеді. Бөлімнен шықпас бұрын WAV сақтаңыз.','Звук обрабатывается на устройстве. Сохраните WAV до выхода из раздела.','Audio stays on this device. Save WAV before leaving this page.')} · ≤ 6 min / 100 MB</p>
  {error&&<p role="alert">⚠ {error}</p>}
  {busy&&<aside role="status">{busy} {running&&clock(elapsed)} {worker.current&&<button onClick={cancel}>{t('Тоқтату','Отмена','Cancel')}</button>}</aside>}
  <fieldset disabled={!!busy}>
   <section><div className="row">{upload(-1,t('Ән ашу','Открыть песню','Open song'))}
    <button disabled={!original} onClick={()=>split(true)}>▷ {t('5 с сынақ','Проба 5 с','Test 5 s')}</button>
    <button className="blue" disabled={!original} onClick={()=>split(false)}>{t('Вокал мен минусты ажырату','Разделить вокал и минус','Separate vocals and music')}</button>
   </div>
   <p>Demucs · 181 MB · {t('Алғашқы ажыратуда жүктеледі. Бірнеше минут кетуі мүмкін.','Загрузка при первом разделении. Может занять несколько минут.','Downloads on first split. May take several minutes.')}</p>
   <details><summary>{t('Жергілікті модель','Локальная модель','Local model')} · htdemucs_embedded.onnx</summary><input type="file" accept=".onnx" ref={model}/></details></section>
   <section>
    <div className="row"><button className="blue" disabled={!current} onClick={()=>playing?stop(pos):play(current,pos)}>{playing?'Ⅱ Pause':'▶ Play'}</button>
    <button onClick={()=>stop()}>■ Stop</button>
    <strong>{clock(pos)} / {clock(current?.duration||0)}</strong>
    {preview&&<b>5 s Preview</b>}
    {result&&original&&<button onClick={()=>{A(!ab);if(playing)play(ab?result:original,pos);else T(0)}}>{ab?'A · Original':'B · Mix'} ⇄</button>}
    </div>
    <input aria-label="Timeline" type="range" min="0" max={current?.duration||1} step=".01" value={pos} disabled={!current} onChange={e=>playing?play(current,+e.target.value):T(+e.target.value)}/>
    {tracks.map((b,i)=><article key={i}>
     <div>{upload(i,names[i])}<div className="row">
      <button disabled={!b} onClick={()=>play(b)}>▶ Solo</button>
      <button disabled={!b} onClick={()=>save(b!,i?'Vocal':'Music')}>↓ WAV</button></div></div>
     <div className="clip" style={{width:(b?100*b.duration/duration:100)+'%'}}><Wave b={b}/></div>
     <div><output>{vol[i]<=-48?'Mute':vol[i]+' dB'}</output>
      <input type="range" aria-label={names[i]} min="-48" max="10" value={vol[i]} disabled={!b} onChange={e=>{
       const f=vol.slice();f[i]=+e.target.value;V(f);R(null);A(false);stop()
      }}/></div>
    </article>)}
    <p>{t('Дайын бит пен вокалды бөлек ашуға болады. Деңгейді өзгерткен соң Mix немесе пресетті басыңыз.','Можно открыть бит и голос отдельно. После изменения уровня нажмите Mix или пресет.','You can load a beat and vocal separately. Apply Mix or a preset after adjusting levels.')}</p>
   </section>
   <section><small>AUTO MIX & MASTER</small>
   <div className="row">{['Mix',...presets].map((s,i)=><button key={s} className={result&&preset===i-1?'blue':''} disabled={!duration} onClick={()=>render(tracks,vol,i-1)}>{s}</button>)}
   <button className="export" disabled={!result} onClick={()=>save(result!,presets[preset]||'Mix')}>↓ {preview?'Preview':'Master'} WAV</button>
   <button onClick={()=>{stop();set([null,null]);orig(null);R(null);Q(false);E('');V([0,0]);A(false)}}>{t('Тазалау','Сброс','Reset')}</button></div></section>
  </fieldset></div>
}
export default function mount({parentElement,data}:{parentElement:HTMLElement,data:Props}){
 let host=parentElement.querySelector<HTMLDivElement>('.studio-root')
 if(!host){
  host=document.createElement('div');host.className='studio-root';parentElement.append(host)
  const root=createRoot(host);Object.assign(host,{root})
  const obs=new MutationObserver(()=>{if(!host!.isConnected){obs.disconnect();root.unmount()}})
  obs.observe(document.body,{subtree:true,childList:true})
 }
 ;(host as any).root.render(<App {...data}/>)
}
