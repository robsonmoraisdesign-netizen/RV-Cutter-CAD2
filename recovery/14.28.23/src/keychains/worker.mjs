import Module from 'manifold-3d';
import {generateKeychain} from './geometry.mjs';
let kernel;
self.onmessage=async ({data})=>{
  try {
    kernel??=Module(data.wasm ? {wasmBinary:data.wasm,locateFile:name=>name} : {locateFile:()=>new URL('manifold.wasm',self.location.href).href}).then(m=>{m.setup();return m;});
    const result=generateKeychain(await kernel,data.params);
    const transfers=[result.base,result.insert,result.single].flatMap(mesh=>[mesh.positions.buffer,mesh.indices.buffer]);
    self.postMessage({id:data.id,result},transfers);
  } catch(e) {self.postMessage({id:data.id,error:e.message});}
};
