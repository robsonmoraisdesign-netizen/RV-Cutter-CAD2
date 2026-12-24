import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {generateKeychain,settings} from './src/keychains/geometry.mjs';
import {binarySTL} from './src/roller-geometry.mjs';
const kernel=await Module();kernel.setup();
for(const style of ['flame','oval']) for(const text of ['Samuel','Robson','Lívia','João Pedro','A','WWW']){
  const result=generateKeychain(kernel,{text,style});
  if(style==='flame' && text==='Samuel'){
    assert.ok(Math.abs(result.width-76.2)<.02);
    assert.ok(Math.abs(result.height-23.67)<.02);
    assert.equal(result.thickness,2.5);
  }
  for(const part of [result.base,result.insert,result.single]){
    const {positions,indices}=part;
    const validatingMesh=new kernel.Mesh({numProp:3,vertProperties:positions,triVerts:indices});
    validatingMesh.merge();
    const solid=new kernel.Manifold(validatingMesh), components=solid.decompose();
    assert.equal(solid.status(),'NoError');
    assert.ok(solid.volume()>0);
    if(part!==result.insert)assert.equal(components.length,1);
    if(text==='Samuel' && style==='flame' && part===result.insert)assert.equal(components.length,3);
    for(const component of components)component.delete();
    solid.delete();
    const edges=new Map();
    for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3];
      const key=Math.min(a,b)+','+Math.max(a,b);
      edges.set(key,(edges.get(key)||0)+(a<b?1:-1));
    }
    for(const balance of edges.values()) assert.equal(balance,0);
    assert.ok(positions.every(Number.isFinite));
    assert.equal(new DataView(binarySTL(part)).getUint32(80,true),indices.length/3);
  }
  console.log(style,text,result.width.toFixed(2),result.height.toFixed(2));
}
for(const bad of [{text:''},{text:'😃'},{text:'a'.repeat(19)},{gap:-.1},{style:'other'}]) assert.throws(()=>settings(bad));
