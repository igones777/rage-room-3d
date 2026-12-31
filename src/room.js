import * as THREE from 'three';
import {material,mesh,box,oval,tube} from './models.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {crackTexture} from './effects.js';

let seed=13491;
function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function noiseTexture(kind) {
  const n=512,c=document.createElement('canvas');c.width=c.height=n;
  const ctx=c.getContext('2d'),im=ctx.createImageData(n,n);
  const grids=[8,24,64].map(s=>({s,values:Float32Array.from({length:s*s},()=>random())}));
  function sample(g,x,y) {
    const a=x/n*g.s,b=y/n*g.s,ix=Math.floor(a),iy=Math.floor(b);
    let fx=a-ix,fy=b-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
    const v=(i,j)=>g.values[(j%g.s)*g.s+(i%g.s)];
    return (v(ix,iy)*(1-fx)+v(ix+1,iy)*fx)*(1-fy)+(v(ix,iy+1)*(1-fx)+v(ix+1,iy+1)*fx)*fy;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4;
    const noise=(sample(grids[0],x,y)-.5)*24+(sample(grids[1],x,y)-.5)*17+(sample(grids[2],x,y)-.5)*13+(random()-.5)*23;
    const base=kind==='floor'?[78,83,82]:kind==='cloth'?[143,143,143]:[118,124,121];
    for(let k=0;k<3;k++)im.data[i+k]=Math.max(0,Math.min(255,base[k]+noise));
    im.data[i+3]=255;
  }
  ctx.putImageData(im,0,0);
  if(kind!=='cloth'){
    for(let i=0;i<1700;i++){
      const x=random()*n,y=random()*n,r=random()*1.6;
      ctx.fillStyle=random()>.6?'#cbd0c129':'#18222238';ctx.beginPath();ctx.ellipse(x,y,r*1.8,r,random()*3,0,Math.PI*2);ctx.fill();
    }
    for(let i=0;i<48;i++){
      ctx.strokeStyle='#26302a13';ctx.lineWidth=random()*2+.3;ctx.beginPath();
      const x=random()*n,y=random()*n;ctx.moveTo(x,y);ctx.lineTo(x+random()*18-9,y+random()*90);ctx.stroke();
    }
  }
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function textureMat(tex,rx,ry,rough=.9,metal=.02) {
  const t=tex.clone();t.repeat.set(rx,ry);t.needsUpdate=true;
  return new THREE.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.025,roughness:rough,metalness:metal,side:THREE.DoubleSide});
}
function signTexture(title,sub,accent='#c9f479') {
  const c=document.createElement('canvas');c.width=1024;c.height=384;
  const x=c.getContext('2d');x.fillStyle='#242d2f';x.fillRect(0,0,1024,384);
  x.strokeStyle='#82908b';x.lineWidth=3;x.strokeRect(14,14,996,356);
  x.fillStyle=accent;x.fillRect(38,39,14,285);
  x.font='900 122px Arial';x.fillStyle='#e0e4d7';x.fillText(title,80,177);
  x.font='600 37px Arial';x.fillStyle='#a4b1a9';x.fillText(sub,86,251);
  x.fillStyle=accent;x.fillRect(86,288,250,6);
  for(let i=0;i<10000;i++){x.fillStyle=random()>.5?'#ffffff0d':'#00000015';x.fillRect(random()*1024,random()*384,random()*3,random()*2)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function stripeTexture() {
  const c=document.createElement('canvas');c.width=512;c.height=64;const x=c.getContext('2d');
  x.fillStyle='#303433';x.fillRect(0,0,512,64);x.fillStyle='#c6a04d';
  for(let i=-64;i<560;i+=64){x.beginPath();x.moveTo(i,0);x.lineTo(i+30,0);x.lineTo(i+94,64);x.lineTo(i+64,64);x.fill()}
  for(let i=0;i<1400;i++){x.fillStyle='#20252544';x.fillRect(random()*512,random()*64,random()*4,random()*2)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.repeat.x=4;return t;
}
export function buildRoom(scene) {
  const room=new THREE.Group();scene.add(room);
  const concrete=noiseTexture('wall'),floorTex=noiseTexture('floor');
  const wall=textureMat(concrete,5,2),floor=textureMat(floorTex,6,7,.86,.08);
  const steel=material('#3a4748',.49,.72),edge=material('#242d2f',.55,.68);
  const pale=material('#727e79',.57,.65),black=material('#1a2325',.74,.42);
  const surfaces=[],solids=[],props=[];
  function plane(pos,rot,size,mat) {
    const p=mesh(room,new THREE.PlaneGeometry(...size),mat,pos,false);p.rotation.set(...rot);p.userData.surface=true;surfaces.push(p);return p;
  }
  plane([0,0,0],[-Math.PI/2,0,0],[12,14],floor);
  plane([0,5.4,0],[Math.PI/2,0,0],[12,14],textureMat(concrete,5,6,.88));
  plane([0,2.7,-7],[0,0,0],[12,5.4],wall);
  plane([0,2.7,7],[0,Math.PI,0],[12,5.4],wall);
  plane([-6,2.7,0],[0,Math.PI/2,0],[14,5.4],textureMat(concrete,6,2));
  plane([6,2.7,0],[0,-Math.PI/2,0],[14,5.4],textureMat(concrete,6,2));
  // Floor expansion joints and a recessed training boundary.
  const joint=material('#394140',.98);
  for(let x=-5;x<=5;x+=2)box(room,joint,[x,.001,0],[.013,.003,14],.001,false);
  for(let z=-6;z<=6;z+=2)box(room,joint,[0,.001,z],[12,.003,.013],.001,false);
  const marking=material('#a7aa80',.85,.1);
  for(const x of [-1.7,1.7])for(let z=-2.4;z<3;z+=.46)box(room,marking,[x,.008,z],[.035,.006,.24],.002,false);
  for(const z of [-2.6,2.9])box(room,marking,[0,.008,z],[3.4,.006,.035],.002,false);
  const stripe=new THREE.MeshStandardMaterial({map:stripeTexture(),roughness:.85});
  for(const z of [-6.94,6.94]){
    box(room,edge,[0,.21,z],[12,.40,.12],.025);
    const band=mesh(room,new THREE.PlaneGeometry(11.9,.13),stripe,[0,.44,z+(z<0?.07:-.07)],false);
    if(z>0)band.rotation.y=Math.PI;
    for(let x=-5.8;x<=5.9;x+=2.9){
      box(room,steel,[x,2.7,z],[.13,5.3,.18],.02);
      for(const y of [.58,2.55,4.8])oval(room,pale,[x,y,z+(z<0?.11:-.11)],[.028,.028,.019],true);
    }
    box(room,steel,[0,4.75,z],[12,.18,.22],.025);
  }
  for(const x of [-5.94,5.94]){
    box(room,edge,[x,.22,0],[.14,.42,14],.02);
    for(let z=-6.8;z<7;z+=2.7){
      box(room,steel,[x,2.7,z],[.19,5.3,.16],.02);
      box(room,edge,[x,4.77,z],[.22,.32,.42],.025);
    }
    for(const y of [3.88,4.19]){
      tube(room,[[x*.975,y,-7],[x*.975,y,0],[x*.975,y,7]],y>4?.045:.07,pale,24);
      for(let z=-6.5;z<7;z+=2.7)box(room,edge,[x*.974,y,z],[.16,.19,.055],.02);
    }
  }
  for(let z=-6.5;z<=6.5;z+=2.6){
    box(room,steel,[0,5.21,z],[12,.20,.17],.025);
    box(room,edge,[0,5.10,z],[12,.055,.27],.01);
  }
  // Back wall sign and recessed utility panels.
  const signMat=new THREE.MeshStandardMaterial({map:signTexture('RAGE ROOM','TRAINING BAY  /  01'),roughness:.76});
  box(room,edge,[0,3.05,-6.88],[4.45,1.67,.18],.055);
  mesh(room,new THREE.PlaneGeometry(4.25,1.48),signMat,[0,3.05,-6.78],false);
  for(const x of [-4.15,4.15]){
    box(room,edge,[x,1.75,-6.87],[1.7,2.45,.15],.05);
    box(room,steel,[x,1.75,-6.76],[1.56,2.27,.10],.035);
    for(let j=0;j<9;j++)box(room,black,[x,1.20+j*.13,-6.69],[1.13,.045,.035],.01,false);
  }
  const scuff=new THREE.MeshStandardMaterial({map:crackTexture(),transparent:true,opacity:.72,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-2});
  for(const [x,y,z,angle,scale] of [[-2.8,1.15,-6.985,0,.7],[2.8,2.05,-6.985,0,.85],[-5.985,1.65,-3.5,Math.PI/2,.8],[5.985,1.15,-2,-Math.PI/2,.65]]){
    const m=mesh(room,new THREE.PlaneGeometry(scale,scale),scuff,[x,y,z],false);m.rotation.y=angle;
  }
  const warm=new THREE.MeshStandardMaterial({color:'#ffe4b2',emissive:'#ffc170',emissiveIntensity:3.5,roughness:.5});
  const cool=new THREE.MeshStandardMaterial({color:'#bce9ee',emissive:'#7bc6da',emissiveIntensity:3,roughness:.5});
  for(const z of [-4.8,-1.5,1.8,5.1])for(const x of [-2.45,2.45]){
    box(room,edge,[x,5.06,z],[.44,.14,2.25],.035);
    box(room,x<0?warm:cool,[x,4.975,z],[.30,.025,2.03],.008,false);
  }
  // Practical lights, limited shadow casters for common GPUs.
  scene.add(new THREE.HemisphereLight('#d4e4de','#6d7776',1.55));
  const key=new THREE.SpotLight('#ffe5bd',95,18,Math.PI*.32,.62,2);
  key.position.set(-1.8,4.9,1.2);key.target.position.set(0,1,0);key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0003;key.shadow.normalBias=.025;key.shadow.camera.near=.3;key.shadow.camera.far=18;
  scene.add(key,key.target);
  const fill=new THREE.PointLight('#a4dce9',42,12,2);fill.position.set(3.3,3.8,-1.8);scene.add(fill);
  const rim=new THREE.PointLight('#f1ad70',28,10,2);rim.position.set(-3.8,2.8,-4.2);scene.add(rim);
  // Movable-looking training blocks, with actual raycast colliders.
  const rubber=material('#49524e',.94,.05),metal=material('#545e5a',.62,.48);
  function crate(x,z,angle=0) {
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=angle;room.add(g);
    const core=box(g,rubber,[0,.35,0],[.72,.68,.72],.055);core.userData.prop=true;
    for(const y of [.12,.58]){
      box(g,metal,[0,y,0],[.75,.047,.75],.018);
      for(const sx of [-.32,.32])for(const sz of [-.32,.32])oval(g,pale,[sx,y+.025,sz],[.025,.014,.025],true);
    }
    props.push(core);solids.push(new THREE.Box3().setFromObject(g));
  }
  crate(-3.1,-2.9,.14);crate(3.4,-3.7,-.17);crate(-4.4,2.2,.12);
  const dustGeo=new THREE.BufferGeometry(),positions=[];
  for(let i=0;i<160;i++)positions.push((random()-.5)*11,.25+random()*4.7,(random()-.5)*13);
  dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:'#e4d9b9',size:.012,transparent:true,opacity:.36,depthWrite:false}));
  room.add(dust);
  // Batch stationary meshes by material to reduce draw calls.
  room.updateMatrixWorld(true);
  const batches=new Map(),keep=new Set([...surfaces,...props]);
  room.traverse(o=>{
    if(!o.isMesh||keep.has(o)||Array.isArray(o.material))return;
    const key=o.material.uuid+'|'+o.castShadow;
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(o);
  });
  for(const list of batches.values()){
    if(list.length<2)continue;
    const geos=list.map(o=>{
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      for(const name of Object.keys(g.attributes))if(!['position','normal','uv'].includes(name))g.deleteAttribute(name);
      return g;
    });
    const merged=mergeGeometries(geos,false);
    if(merged){
      const m=new THREE.Mesh(merged,list[0].material);m.castShadow=list[0].castShadow;m.receiveShadow=true;room.add(m);
      list.forEach(o=>o.removeFromParent());
    }
    geos.forEach(g=>g.dispose());
  }
  return {room,surfaces,props,solids,key,dust};
}
