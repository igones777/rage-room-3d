export const defaults={
  player:{skin:'#c58c68',hair:'#433129',outfit:'#394b54',glove:'#48574e',faceWidth:1,hairStyle:0,beard:0,build:1},
  settings:{quality:'high',sensitivity:1,volume:.55,shake:true,invert:false},
  targetId:'atlas',custom:[]
};
export function loadState(){
  try{
    const saved=JSON.parse(localStorage.getItem('rage-room-state-v1')||'{}');
    return {player:{...defaults.player,...saved.player},settings:{...defaults.settings,...saved.settings},targetId:saved.targetId||'atlas',custom:Array.isArray(saved.custom)?saved.custom:[]};
  }catch{return structuredClone(defaults)}
}
export function saveState(s){try{localStorage.setItem('rage-room-state-v1',JSON.stringify(s));return true}catch{return false}}
function database(){
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open('rage-room-assets',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('models');
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
}
export async function modelStore(id,blob){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('models',blob?'readwrite':'readonly'),store=tx.objectStore('models');
    const req=blob?store.put(blob,id):store.get(id);
    let result;req.onsuccess=()=>result=req.result;
    tx.oncomplete=()=>{db.close();resolve(result)};tx.onerror=()=>{db.close();reject(tx.error)};
  });
}
export async function loadGlb(id){
  const blob=await modelStore(id);if(!blob)throw Error('Modelo local não encontrado.');
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const loader=new GLTFLoader(),buffer=await blob.arrayBuffer();
  const gltf=await new Promise((resolve,reject)=>loader.parse(buffer,'',resolve,reject));
  const THREE=await import('three'),root=new THREE.Group(),model=gltf.scene;
  const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  if(!Number.isFinite(size.y)||size.y<.01)throw Error('O modelo não tem altura válida.');
  model.position.x-=center.x;model.position.z-=center.z;model.position.y-=bounds.min.y;
  const scale=1.9/size.y;const pivot=new THREE.Group();pivot.scale.setScalar(scale);pivot.add(model);root.add(pivot);
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)m.userData.transient=true}});
  const mixer=gltf.animations.length?new THREE.AnimationMixer(model):null;
  if(mixer)mixer.clipAction(gltf.animations[0]).play();
  root.userData={imported:true,mixer};return root;
}
export function disposeObject(root){
  const materials=new Set(),textures=new Set();
  root.traverse(o=>{
    if(o.geometry&&!o.geometry.userData.shared)o.geometry.dispose();
    if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.userData?.transient)materials.add(m);
  });
  for(const m of materials){
    m.userData.disposed=true;
    for(const value of Object.values(m))if(value?.isTexture&&value!==m.bumpMap&&!value.userData?.shared)textures.add(value);
    m.dispose();
  }
  textures.forEach(t=>t.dispose());
}
