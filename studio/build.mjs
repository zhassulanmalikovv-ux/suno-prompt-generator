import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
const worker=await build({entryPoints:['split.js'],bundle:true,format:'esm',target:'es2020',write:false,minify:true});
const bundle=await build({entryPoints:['src.tsx'],bundle:true,format:'esm',target:'es2020',write:false,minify:true,
  define:{WORKER_SOURCE:JSON.stringify(worker.outputFiles[0].text),'process.env.NODE_ENV':'"production"'}});
const licenses=['demucs-web','react','react-dom'].map(name=>name+'\n'+readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n');
writeFileSync('studio.js',bundle.outputFiles[0].text+'\n/*\n'+licenses+'\n*/\n');
