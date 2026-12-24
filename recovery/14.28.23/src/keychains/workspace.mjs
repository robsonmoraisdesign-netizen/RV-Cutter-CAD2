import {binarySTL} from '../roller-geometry.mjs';
import {createViewer} from './viewer.mjs';
import {styles,initial,settings} from './geometry.mjs';

function svgDrawing(profiles) {
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
  const pts=profiles.base.flat(),xs=pts.map(p=>p[0]),ys=pts.map(p=>-p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  svg.setAttribute('viewBox',[x-w*.07,y-h*.15,w*1.14,h*1.30].join(' '));
  svg.setAttribute('aria-label','Vista frontal do chaveiro');
  for(const [polys,color] of [[profiles.base,'#df3434'],[profiles.insert,'#fbd52c']]){
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',polys.map(loop=>'M'+loop.map(([u,v])=>u.toFixed(3)+' '+(-v).toFixed(3)).join('L')+'Z').join(''));
    path.setAttribute('fill',color);path.setAttribute('fill-rule','evenodd');svg.append(path);
  }
  return svg;
}
export function createKeychainWorkspace({saveProject,saveFile,onExit,createWorker=()=>new Worker('keychain-worker.js',{type:'module'}),wasm}) {
  const el=document.createElement('section');el.id='keychainWorkspace';el.hidden=true;
  el.innerHTML=`<header class="kc-head"><button type="button" data-k="home">← Biblioteca</button><h1>Chaveiros personalizados</h1><button type="button" data-k="project">Salvar .rvcad</button></header>
    <div class="kc-layout"><aside><h2>Estilo do chaveiro</h2><div class="kc-styles"></div>
    <label>Nome no chaveiro<input data-k="text" type="text" maxlength="18" autocomplete="off" spellcheck="false"></label>
    <details><summary>Medidas e encaixe</summary><label>Base (mm)<input data-k="backing" type="number" min=".8" max="5" step=".1"></label><label>Encaixe (mm de altura)<input data-k="inset" type="number" min=".6" max="4" step=".1"></label><label>Folga lateral (mm)<input data-k="gap" type="number" min="0" max=".5" step=".05"></label></details>
    <div class="kc-output"><h2>Impressão 3D</h2><label>Arquivo STL<select data-k="part"><option value="single">Peça única • nome em relevo</option><option value="base">Base vermelha com letras</option><option value="insert">Encaixe amarelo</option></select></label>
    <button class="kc-primary" type="button" data-k="export">Exportar STL</button></div>
    <p data-k="status" role="status"></p></aside><div class="kc-preview"><div class="kc-tools"><button data-k="front">Vista frontal</button><button data-k="orbit">Vista 3D</button></div><div class="kc-view"></div><div class="kc-plan" hidden></div><output data-k="measure"></output></div></div>`;
  document.body.append(el);
  const $=k=>el.querySelector('[data-k="'+k+'"]');
  const view=el.querySelector('.kc-view'),plan=el.querySelector('.kc-plan'),shelf=el.querySelector('.kc-styles');
  let record=null,worker=null,viewer=null,current=null,timer,revision=0,stored='',writes=Promise.resolve(),leaving=false,activeStyle=initial.style;
  const status=message=>{$('status').textContent=message;};
  const inputs=['text','backing','inset','gap'];
  function params(){return settings({style:activeStyle,text:$('text').value,backing:$('backing').valueAsNumber,inset:$('inset').valueAsNumber,gap:$('gap').valueAsNumber});}
  function display(front){plan.hidden=!front;view.hidden=front;$('front').setAttribute('aria-pressed',String(front));$('orbit').setAttribute('aria-pressed',String(!front));}
  function style(value){activeStyle=value;for(const b of shelf.children)b.setAttribute('aria-pressed',String(b.value===value));}
  for(const [key,name] of Object.entries(styles)){
    const b=document.createElement('button');b.type='button';b.textContent=name;b.value=key;
    b.onclick=()=>{style(key);schedule();};shelf.append(b);
  }
  function schedule(){
    const id=++revision;clearTimeout(timer);current=null;$('export').disabled=true;
    view.style.visibility='hidden';plan.replaceChildren();$('measure').textContent='';
    try{
      const parameters=params();status('Gerando chaveiro…');
      timer=setTimeout(()=>worker?.postMessage({id,params:parameters,wasm}),120);
    }catch(e){status(e.message);}
  }
  for(const key of inputs)$(key).oninput=schedule;
  $('front').onclick=()=>display(true);$('orbit').onclick=()=>{if(viewer){display(false);viewer.fit();}};
  async function save(){
    if(!record)return true;
    const config=params(),name=record.keychain.text===config.text?record.name:'Chaveiro · '+config.text;
    const snapshot={...record,name,keychain:config};
    const signature=JSON.stringify([name,config]);
    if(stored===signature){await writes;return true;}
    snapshot.savedAt=new Date().toISOString();
    const id=snapshot.id;
    const next=writes.catch(()=>{}).then(()=>saveProject(snapshot));writes=next;await next;
    if(record?.id===id){record=snapshot;stored=signature;}
    return true;
  }
  function dispose(){
    clearTimeout(timer);revision++;worker?.terminate();worker=null;viewer?.dispose();viewer=null;
    record=null;current=null;plan.replaceChildren();el.hidden=true;
    const head=document.querySelector('.app-header');if(head)head.hidden=false;
  }
  function open(existing){
    if(record)throw Error('Feche o chaveiro atual antes de abrir outro.');
    if(existing && (existing.format!=='rv-cad-13'||existing.projectType!=='keychain'||!existing.keychain))throw Error('Projeto de chaveiro inválido.');
    const config=settings(existing?.keychain??initial);
    record=existing?structuredClone(existing):{format:'rv-cad-13',version:'14.28.29',projectType:'keychain',id:crypto.randomUUID(),name:'Chaveiro · '+config.text,objects:[{kind:'keychain',loops:[]}],keychain:config};
    stored=existing?JSON.stringify([record.name,config]):'';
    style(config.style);for(const key of inputs)$(key).value=config[key];
    el.hidden=false;const head=document.querySelector('.app-header');if(head)head.hidden=true;
    $('part').value='single';display(false);
    try{viewer=createViewer(view);}catch{viewer=null;display(true);}
    $('orbit').disabled=!viewer;
    try {worker=createWorker();}catch(e){dispose();throw e;}
    worker.onmessage=({data})=>{
      if(data.id!==revision || !record)return;
      if(data.error){status(data.error);return;}
      try{
        const p=params();current=data.result;plan.replaceChildren(svgDrawing(current.profiles));
        viewer?.show(current,p.backing);view.style.visibility='visible';
        $('measure').textContent=[current.width,current.height,current.thickness].map(n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2})).join(' × ')+' mm';
        $('export').disabled=false;status('');
      }catch(e){current=null;$('export').disabled=true;status(e.message);}
    };
    worker.onerror=()=>{current=null;$('export').disabled=true;status('Não foi possível iniciar o motor de geometria.');};
    schedule();
  }
  $('export').onclick=async()=>{
    if(!current)return;
    try{
      const key=$('part').value,names={single:'inteiro',base:'base',insert:'encaixe'};
      await saveFile(params().text+'-'+names[key]+'.stl',binarySTL(current[key]),'stl');
    }catch(e){status(e.message);}
  };
  $('project').onclick=async()=>{try{await save();await saveFile(record.name.replace(/[<>:"/\\|?*]/g,'-')+'.rvcad',JSON.stringify(record),'project');}catch(e){status(e.message);}};
  $('home').onclick=async()=>{
    if(leaving)return;leaving=true;
    try{
      try{params();}catch(e){if(!window.confirm(e.message+' Voltar sem salvar estas alterações?'))return;dispose();await onExit();return;}
      await save();dispose();await onExit();
    }catch(e){status(e.message);}finally{leaving=false;}
  };
  window.addEventListener('keydown',e=>{
    if(!record)return;e.stopImmediatePropagation();
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();$('project').click();}
  },true);
  return {open,save,dispose,get active(){return !!record;}};
}
