import * as THREE from 'three';
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js';

// Soft, non-graphic discoloration projected onto the actual head surface.
export function createBruises(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  let seed=441;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const g=ctx.createRadialGradient(62,65,3,64,64,62);
  g.addColorStop(0,'rgba(100,49,73,.74)');g.addColorStop(.36,'rgba(126,62,77,.62)');
  g.addColorStop(.68,'rgba(162,76,68,.33)');g.addColorStop(1,'rgba(172,84,67,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  ctx.globalCompositeOperation='source-atop';
  for(let i=0;i<600;i++){
    ctx.fillStyle=rand()>.5?'rgba(78,42,68,.10)':'rgba(188,94,76,.10)';
    ctx.beginPath();ctx.arc(64+(rand()-.5)*102,64+(rand()-.5)*102,rand()*2.2,0,Math.PI*2);ctx.fill();
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.94,polygonOffset:true,polygonOffsetFactor:-4});
  const marks=[];
  function add(hit,normal,power,head){
    if(!head||!hit.object?.userData.faceSurface)return;
    let o=hit.object;while(o&&o!==head)o=o.parent;
    if(!o)return;
    const size=.055+power*.045;
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
    const orientation=new THREE.Euler().setFromQuaternion(q);
    hit.object.updateWorldMatrix(true,false);
    let geo;
    try{geo=new DecalGeometry(hit.object,hit.point,orientation,new THREE.Vector3(size,size*.76,.075))}
    catch{return}
    geo.applyMatrix4(hit.object.matrixWorld.clone().invert());
    const mark=new THREE.Mesh(geo,mat);mark.renderOrder=2;hit.object.add(mark);marks.push(mark);
    if(marks.length>18){const old=marks.shift();old.removeFromParent();old.geometry.dispose()}
  }
  function clear(){for(const m of marks){m.removeFromParent();m.geometry.dispose()}marks.length=0}
  return {add,clear};
}
