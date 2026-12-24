import flame from './flame.json' with {type:'json'};
import lettering from './lettering.json' with {type:'json'};

export const styles = {flame:'Chamas retrô', oval:'Placa oval'};
export const initial = {style:'flame', text:'Samuel', backing:1, inset:1.5, gap:0.2};
const left = -21.16, right = 32.63;
function bounds(loops) {
  let x0=Infinity, y0=Infinity, x1=-Infinity, y1=-Infinity;
  for (const loop of loops) for (const [x,y] of loop) {
    x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x); y1=Math.max(y1,y);
  }
  return {x0,y0,x1,y1};
}
export function settings(raw={}) {
  const p={...initial,...raw};
  if (!Object.hasOwn(styles,p.style)) throw Error('Escolha um estilo disponível.');
  if (typeof p.text!=='string') throw Error('Informe o nome.');
  p.text=p.text.normalize('NFC').trim().replace(/\s+/g,' ');
  if (!p.text || p.text.length>18 || !/[\p{L}\d]/u.test(p.text)) throw Error('Use de 1 a 18 caracteres, com pelo menos uma letra ou número.');
  for (const c of p.text) if (c!==' ' && !Object.hasOwn(lettering,c)) throw Error('Caractere indisponível: '+c);
  for (const [key,min,max] of [['backing',0.8,5],['inset',0.6,4],['gap',0,0.5]]) {
    if (!Number.isFinite(p[key]) || p[key]<min || p[key]>max) throw Error('Confira a espessura e a folga informadas.');
  }
  return p;
}
function band(x) {
  const hits=[];
  for (let i=0;i<flame.field.length;i++) {
    const a=flame.field[i], b=flame.field[(i+1)%flame.field.length];
    if ((a[0]>x)!==(b[0]>x)) hits.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));
  }
  return [Math.min(...hits),Math.max(...hits)];
}
function mapLoops(loops,fn) {return loops.map(loop=>loop.map(([x,y])=>fn(x,y)));}
function makeGlyph(c,retro) {
  if (c===' ') return {width:4,loops:[]};
  const source=retro && c!=='s' && flame.originalInk[c.toUpperCase()];
  if (source) {
    const b=bounds(source);
    return {width:b.x1-b.x0,loops:mapLoops(source,(x,y)=>{
      const [top,bottom]=band(x); return [x-b.x0,(y-top)/(bottom-top)];
    })};
  }
  const loops=lettering[c], b=bounds(loops);
  // Shared baseline and cap height retain accents, counters and descenders.
  if (retro && /[\p{L}\d]/u.test(c)) {
    const plain=bounds(lettering[c.normalize('NFD')[0]]||loops);
    const capHeight=Math.max(.48,plain.y1-plain.y0);
    const scale=10.6/capHeight;
    const top=b.y0<plain.y0-.04 ? .045 : .11;
    const bottom=.89;
    return {width:(b.x1-b.x0)*scale,loops:mapLoops(loops,(x,y)=>[(x-b.x0)*scale,top+(y-b.y0)*(bottom-top)/(b.y1-b.y0)])};
  }
  return {width:(b.x1-b.x0)*14,loops:mapLoops(loops,(x,y)=>[(x-b.x0)*14,(y+.91)/1.14])};
}
function flameProfile(text) {
  if (text.toUpperCase()==='SAMUEL') return {
    base:flame.base,rim:flame.rim,field:[flame.field],letters:Object.values(flame.originalInk)
  };
  const glyphs=Array.from(text,c=>makeGlyph(c,true));
  const width=glyphs.reduce((sum,g)=>sum+g.width,0)+(glyphs.length-1)*0.38;
  // Keep general-purpose glyphs clear of the inward lick on the left.
  const pad=5.7, span=Math.max(16,width)+pad, dx=span-(right-left);
  const stretch=x=>x<left?x:x>right?x+dx:left+(x-left)*span/(right-left);
  const body=loops=>mapLoops(loops,(x,y)=>[stretch(x),y]);
  let start=left+pad+(span-pad-width)/2;
  const letters=glyphs.map(g=>{
    const placed=mapLoops(g.loops,(x,v)=>{
      const px=start+x;
      const [top,bottom]=band(left+(px-left)*(right-left)/span);
      return [px,top+Math.max(.045,Math.min(.955,v))*(bottom-top)];
    });
    start+=g.width+.38; return placed;
  }).filter(g=>g.length);
  return {base:body(flame.base),rim:body(flame.rim),field:body([flame.field]),letters};
}
function ellipse(cx,cy,rx,ry) {
  return Array.from({length:96},(_,i)=>{const t=i*Math.PI/48;return [cx+rx*Math.cos(t),cy+ry*Math.sin(t)];});
}
function capsule(x0,x1,r) {
  const points=[];
  for (const [center,angle] of [[x1,-Math.PI/2],[x0,Math.PI/2]]) for(let i=0;i<=48;i++) {
    const a=angle+i*Math.PI/48; points.push([center+r*Math.cos(a),r*Math.sin(a)]);
  }
  return points;
}
function ovalProfile(text) {
  const glyphs=Array.from(text,c=>makeGlyph(c,false));
  const width=glyphs.reduce((a,g)=>a+g.width,0)+(glyphs.length-1)*.55;
  const outer=capsule(0,width+1,8.5),hole=ellipse(-3.8,0,1.9,1.9),field=capsule(6.2,Math.max(6.2,width+1),6.3);
  let start=1.5;
  const letters=glyphs.map(g=>{
    const loops=mapLoops(g.loops,(x,v)=>[start+x,(v-.60)*13]);
    start+=g.width+.55;return loops;
  }).filter(g=>g.length);
  return {base:[outer,hole],rim:[outer,field,hole],field:[field],letters};
}

// Profiles from the reference are in front-view coordinates, with Y down.
export function generateKeychain(kernel,raw) {
  const p=settings(raw), profile=p.style==='flame'?flameProfile(p.text):ovalProfile(p.text);
  const allocated=[];
  const own=obj=>{allocated.push(obj);return obj;};
  const section=loops=>own(new kernel.CrossSection(mapLoops(loops,(x,y)=>[x,-y]),'EvenOdd'));
  const extrude=(shape,h,z=0)=>{
    const m=own(shape.extrude(h));return z?own(m.translate([0,0,z])):m;
  };
  const serialize=solid=>{
    if(solid.isEmpty() || solid.status()!=='NoError')throw Error('Não foi possível fechar a geometria.');
    const mesh=solid.getMesh();return {positions:new Float32Array(mesh.vertProperties),indices:new Uint32Array(mesh.triVerts)};
  };
  try {
    const base=section(profile.base),rim=section(profile.rim),field=section(profile.field);
    const letters=own(kernel.CrossSection.union(profile.letters.map(section)));
    const raised=own(own(rim.add(letters)).intersect(base));
    const cavity=own(base.subtract(raised));
    const referenceFit=p.style==='flame' && p.text.toUpperCase()==='SAMUEL' && p.gap===initial.gap;
    const insert=referenceFit
      ? own(kernel.CrossSection.union(flame.originalInserts.map(section)))
      : own(own(field.intersect(cavity)).intersect(own(cavity.offset(-p.gap,'Round',2,96))));
    if (insert.isEmpty())throw Error('A folga eliminou o encaixe.');
    const backing=extrude(base,p.backing),top=extrude(raised,p.inset,p.backing);
    const red=own(backing.add(top)),yellow=extrude(insert,p.inset);
    // A single-colour print needs a physical step to reveal the lettering.
    const fieldTop=extrude(base,p.backing+p.inset-Math.min(.6,p.inset*.5));
    const mono=own(fieldTop.add(red));
    const b=bounds(profile.base);
    return {base:serialize(red),insert:serialize(yellow),single:serialize(mono),
      profiles:{base:base.toPolygons(),insert:insert.toPolygons()},
      width:b.x1-b.x0,height:b.y1-b.y0,thickness:p.backing+p.inset};
  } finally {for (const o of allocated.reverse())o.delete();}
}
