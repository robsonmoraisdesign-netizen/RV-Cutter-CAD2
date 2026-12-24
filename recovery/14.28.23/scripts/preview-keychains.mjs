import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const root=fileURLToPath(new URL('../',import.meta.url));
const pack=async options=>(await build({absWorkingDir:root,write:false,bundle:true,platform:'browser',minify:true,external:['node:*'],...options})).outputFiles[0].text;
const worker=await pack({entryPoints:['src/keychains/worker.mjs'],format:'iife',define:{'import.meta.url':'self.location.href'}});
const wasm=await fs.readFile(path.join(path.dirname(fileURLToPath(import.meta.resolve('manifold-3d'))),'manifold.wasm'));
const css=await fs.readFile(path.join(root,'app/keychains.css'),'utf8');
const main=await pack({format:'iife',stdin:{resolveDir:root,contents:`
import {createKeychainWorkspace} from './src/keychains/workspace.mjs';
const wasm=Uint8Array.from(atob(${JSON.stringify(wasm.toString('base64'))}),c=>c.charCodeAt(0));
const workerURL=URL.createObjectURL(new Blob([${JSON.stringify(worker)}],{type:'text/javascript'}));
const home=document.querySelector('main'),picker=document.getElementById('file'),resume=document.getElementById('resume');
const last='rv-cutter-offline-keychain-v1';
let saved;
try{saved=JSON.parse(localStorage.getItem(last));}catch{}
function showHome(){home.hidden=false;resume.hidden=!saved;}
function download(name,data){const u=URL.createObjectURL(new Blob([data]));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);}
const workspace=createKeychainWorkspace({wasm,createWorker:()=>new Worker(workerURL),saveFile:download,saveProject:async r=>{saved=r;try{localStorage.setItem(last,JSON.stringify(r));}catch{}},onExit:showHome});
function open(record){try{workspace.open(record);home.hidden=true;}catch(e){document.getElementById('msg').textContent=e.message;}}
document.getElementById('new').onclick=()=>open();resume.onclick=()=>open(saved);
document.getElementById('import').onclick=()=>picker.click();
picker.onchange=async()=>{const f=picker.files[0];if(!f)return;try{if(f.size>2e6)throw Error('Projeto muito grande.');open(JSON.parse(await f.text()));}catch(e){document.getElementById('msg').textContent=e.message;}finally{picker.value='';}};
showHome();open(saved);
`}});
const license=await fs.readFile(path.join(root,'src/keychains/Fraunces-LICENSE.txt'),'utf8');
const licenses=await Promise.all(['three','manifold-3d'].map(async name=>{
  const dir=path.dirname(fileURLToPath(import.meta.resolve(name)));
  for(const p of [path.join(dir,'LICENSE'),path.join(dir,'../LICENSE')])try{return name+'\n'+await fs.readFile(p,'utf8');}catch{}
  throw Error('Licença ausente: '+name);
}));
const html=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RV Cutter · Chaveiros personalizados</title><style>body{margin:0;background:#16212a;color:#eef2f4;font:16px system-ui}main{padding:5vw}main button{padding:10px 16px;margin:4px;font:inherit}pre{white-space:pre-wrap}${css}</style><main><h1>Chaveiros personalizados</h1><button id="new">Novo chaveiro</button><button id="resume">Reabrir último chaveiro</button><button id="import">Importar .rvcad</button><input id="file" type="file" accept=".rvcad" hidden><p id="msg" role="status"></p><details><summary>Licenças</summary><pre>${[license,...licenses].join('\n\n').replaceAll('&','&amp;').replaceAll('<','&lt;')}</pre></details></main><script>${main.replace(/<\/script/gi,'<\\/script')}</script></html>`;
const out=path.resolve(process.argv[2]||'RV_Cutter_Chaveiros.html');
await fs.writeFile(out,html);
console.log(out);
