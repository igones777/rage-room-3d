import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {disposeObject} from './storage.js';
let asset;
function loadScan(){
  if(!asset)asset=(async()=>{
    const base=new URL('../assets/head-scan/',import.meta.url),loader=new THREE.TextureLoader();
    const [gltf,albedo,normal]=await Promise.all([
      new GLTFLoader().loadAsync(new URL('LeePerrySmith.glb',base).href),
      loader.loadAsync(new URL('Map-COL.jpg',base).href),
      loader.loadAsync(new URL('Infinite-Level_02_Tangent_SmoothUV.jpg',base).href)
    ]);
    let geometry;gltf.scene.traverse(o=>{if(o.isMesh&&!geometry)geometry=o.geometry});
    if(!geometry)throw Error('Cabeça 3D indisponível.');
    // Remove the broad scan shoulders so the head fits the avatar's clothing.
    geometry=geometry.clone();
    const pos=geometry.attributes.position,indices=geometry.index,kept=[];
    if(indices)for(let i=0;i<indices.count;i+=3){
      const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2);
      if((pos.getY(a)+pos.getY(b)+pos.getY(c))/3>-2.05)kept.push(a,b,c);
    }
    if(kept.length)geometry.setIndex(kept);
    geometry.userData.shared=true;geometry.computeBoundingBox();
    albedo.colorSpace=THREE.SRGBColorSpace;
    const mat=new THREE.MeshStandardMaterial({map:albedo,normalMap:normal,normalScale:new THREE.Vector2(.75,.75),roughness:.78});
    return {geometry,mat};
  })().catch(e=>{asset=null;throw e});
  return asset;
}
export async function attachScan(avatar){
  const {geometry,mat}=await loadScan(),head=avatar.userData.head;
  if(!head)return;
  for(const child of [...head.children]){head.remove(child);disposeObject(child)}
  const fit=new THREE.Group(),scan=new THREE.Mesh(geometry,mat);
  fit.scale.set(.071,.072,.071);
  fit.position.y=.34-3.973*.072;
  scan.castShadow=true;scan.receiveShadow=true;fit.add(scan);head.add(fit);
  scan.userData.faceSurface=true;
  avatar.userData.eyes=[];
}
