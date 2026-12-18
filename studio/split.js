// The worker receives PCM, never a file path or credentials.
import {DemucsProcessor, CONSTANTS} from "demucs-web";
const url="https://huggingface.co/timcsy/demucs-web-onnx/resolve/92e33df61cfc9eb820272aaa62d2ef6dcf4d950d/htdemucs_embedded.onnx";
const bytes=180534758;
const hash="e5e425c17683f163a472462eb5f5a4ffcd11c31858d57fbd0833b012d8b88077";
function stage(name,percent){postMessage({name,percent})}
async function model(local) {
  const cache=await self.caches?.open('studio-demucs-v1').catch(()=>null);
  const existing=local?null:await cache?.match(url);
  const response=local?new Response(local):existing||await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer"});
  if(!response.ok || !response.body) throw Error('HTTP '+response.status);
  const reader=response.body.getReader(), buf=new Uint8Array(bytes);
  let pos=0,last=0;
  for(;;) {
    const {value,done}=await reader.read();
    if(done)break;
    if(pos+value.length>bytes)throw Error('Model size');
    buf.set(value,pos);pos+=value.length;
    if(pos-last>1048576){stage('model',Math.round(100*pos/bytes));last=pos}
  }
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buf)),b=>b.toString(16).padStart(2,"0")).join("");
  if(pos!==bytes||digest!==hash){if(existing)await cache.delete(url); throw Error('Model integrity')}
  if(cache&&!existing)try{await cache.put(url,new Response(buf))}catch{}
  return buf.buffer;
}
self.onmessage=async ({data:{channels,local}})=>{
  try {
    stage("model",0);
    const base="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
    const ort=await import(base+"ort.wasm.min.mjs");
    ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||1):1;
    ort.env.wasm.wasmPaths=base;
    const length=channels[0].length;
    const stride=Math.floor(CONSTANTS.TRAINING_SAMPLES*(1-CONSTANTS.SEGMENT_OVERLAP));
    const count=Math.ceil(length/stride);
    const engine=new DemucsProcessor({ort,sessionOptions:{executionProviders:['wasm']},
      onProgress:({currentSegment})=>stage("split",Math.min(99,Math.floor(100*currentSegment/count)))});
    const weights=await model(local);
    stage("init",0);
    await engine.loadModel(weights);
    stage("split",0);
    const {vocals}=await engine.separate(...channels);
    const parts=[vocals.left,vocals.right];
    for(const ch of parts)if(ch.length!==length||!ch.every(Number.isFinite))throw Error('PCM');
    postMessage({parts},parts.map(x=>x.buffer));
  } catch(error) {postMessage({error:String(error.message||error).slice(0,150)})}
};
