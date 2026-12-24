import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';

export function createViewer(container) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
  renderer.setClearColor(0x000000,0);
  container.append(renderer.domElement);
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(32,1,.1,2000);
  camera.up.set(0,1,0);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enablePan=true;
  const render=()=>renderer.render(scene,camera);
  controls.addEventListener('change',render);
  scene.add(new THREE.HemisphereLight(0xffffff,0xb6a297,2.4));
  const key=new THREE.DirectionalLight(0xfff2df,2.6);key.position.set(-30,70,95);scene.add(key);
  const group=new THREE.Group();
  scene.add(group);
  const materials=[0xda3236,0xffda3c].map(color=>new THREE.MeshStandardMaterial({color,roughness:.68,metalness:.05}));
  let result=null;
  function fit() {
    if(!result)return;
    const box=new THREE.Box3().setFromObject(group),center=box.getCenter(new THREE.Vector3());
    const distance=Math.max(result.height*1.6,result.width/Math.max(.1,camera.aspect))*2.18;
    controls.target.copy(center);
    camera.position.copy(center).add(new THREE.Vector3(.04,-.30,1).normalize().multiplyScalar(distance));
    camera.far=Math.max(2000,distance*8);camera.updateProjectionMatrix();controls.update();render();
  }
  const observer=new ResizeObserver(()=>{
    const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();fit();
  });
  observer.observe(container);
  function clear(){for(const mesh of [...group.children]){group.remove(mesh);mesh.geometry.dispose();}}
  function show(next,backing){
    clear();result=next;
    for(const [i,part] of [next.base,next.insert].entries()){
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.BufferAttribute(part.positions,3));
      geometry.setIndex(new THREE.BufferAttribute(part.indices,1));
      const flat=geometry.toNonIndexed();geometry.dispose();flat.computeVertexNormals();
      const mesh=new THREE.Mesh(flat,materials[i]);mesh.position.z=i?backing:0;group.add(mesh);
    }
    fit();
  }
  return {show,fit,dispose(){observer.disconnect();controls.dispose();clear();materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}};
}
