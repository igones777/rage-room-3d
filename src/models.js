import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {portraitTexture} from './portraits.js';

const sphere = new THREE.SphereGeometry(1, 24, 16);
const smallSphere = new THREE.SphereGeometry(1, 12, 9);
sphere.userData.shared=true;smallSphere.userData.shared=true;
const mats = new Map();
let grain;
function grainTexture(){
  if(grain)return grain;
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d'),im=ctx.createImageData(256,256);let seed=5831;
  for(let i=0;i<im.data.length;i+=4){
    seed=(seed*1664525+1013904223)>>>0;
    const v=105+(seed>>>25);im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;
  }
  ctx.putImageData(im,0,0);grain=new THREE.CanvasTexture(c);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;return grain;
}
export function material(color, roughness=.76, metalness=0) {
  const key = color+'|'+roughness+'|'+metalness;
  if (!mats.has(key)) mats.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness}));
  return mats.get(key);
}
export function mesh(parent, geometry, mat, pos=[0,0,0], shadow=true) {
  const m=new THREE.Mesh(geometry,mat);
  m.position.set(...pos);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
export function oval(parent, mat, pos, scale, small=false) {
  const m=mesh(parent,small?smallSphere:sphere,mat,pos);
  m.scale.set(...scale);return m;
}
export function box(parent, mat, pos, size, radius=.02, shadow=true) {
  return mesh(parent,new RoundedBoxGeometry(...size,2,Math.min(radius,...size.map(x=>x*.48))),mat,pos,shadow);
}
export function tube(parent, points, radius, mat, segments=16) {
  return mesh(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),segments,radius,7,false),mat);
}
function limb(parent,a,b,ra,rb,mat) {
  const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),d=vb.clone().sub(va);
  const m=mesh(parent,new THREE.CylinderGeometry(rb,ra,d.length(),20,3),mat,va.clone().add(vb).multiplyScalar(.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  oval(parent,mat,a,[ra,ra,ra],true);oval(parent,mat,b,[rb,rb,rb],true);return m;
}
function organicLimb(parent,points,radii,mat){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const seg=28,sides=20,frames=curve.computeFrenetFrames(seg,false),v=[],uv=[],idx=[];
  for(let i=0;i<=seg;i++){
    const t=i/seg,p=curve.getPointAt(t),f=t*(radii.length-1),j=Math.min(radii.length-2,Math.floor(f)),a=f-j;
    const r=THREE.MathUtils.lerp(radii[j],radii[j+1],a*a*(3-2*a));
    for(let k=0;k<=sides;k++){
      const u=k/sides*Math.PI*2,q=p.clone().addScaledVector(frames.normals[i],Math.cos(u)*r).addScaledVector(frames.binormals[i],Math.sin(u)*r*.92);
      v.push(q.x,q.y,q.z);uv.push(k/sides,t);
    }
  }
  for(let i=0;i<seg;i++)for(let k=0;k<sides;k++){
    const a=i*(sides+1)+k,b=a+sides+1;idx.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new THREE.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  return mesh(parent,g,mat);
}
function rings(parent,rows,mat) {
  const v=[],uv=[],idx=[],n=40;
  rows.forEach(([y,x,z,offset=0],j)=>{
    for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;v.push(Math.sin(a)*x,y,Math.cos(a)*z+offset);uv.push(i/n,j/(rows.length-1));}
  });
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){
    const a=j*(n+1)+i,b=a+n+1;idx.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new THREE.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  return mesh(parent,g,mat);
}
const gauss=(x,y,cx,cy,wx,wy)=>Math.exp(-(((x-cx)/wx)**2)-(((y-cy)/wy)**2));
function facePoint(phi,lat,c,offset=0) {
  const y=Math.sin(lat),r=Math.cos(lat);
  const jaw=1-.20*Math.max(0,-y);
  let x=Math.sin(phi)*r*.137*c.faceWidth*jaw;
  let z=Math.cos(phi)*r*.132;
  const yy=y*.174;
  const f=Math.pow(Math.max(0,Math.cos(phi)),5);
  z+=f*(c.portrait?.42:1)*(.050*gauss(x,yy,0,-.003,.026,.056)
    +.014*gauss(x,yy,0,-.035,.047,.025)
    +.012*gauss(x,yy,-.075,-.022,.038,.044)+.012*gauss(x,yy,.075,-.022,.038,.044)
    -.014*gauss(x,yy,-.055,.034,.034,.023)-.014*gauss(x,yy,.055,.034,.034,.023)
    +.013*gauss(x,yy,0,.071,.10,.022)+.015*gauss(x,yy,0,-.119,.065,.035));
  return [x+Math.sin(phi)*offset,yy,z+Math.cos(phi)*offset];
}
function faceGeometry(c) {
  const v=[],uv=[],idx=[],colors=[],nx=80,ny=48;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const phi=(i/nx-.5)*Math.PI*2,lat=(j/ny-.5)*Math.PI;
    const p=facePoint(phi,lat,c);v.push(...p);uv.push(i/nx,j/ny);
    const front=Math.max(0,Math.cos(phi)),cheek=front*(gauss(p[0],p[1],-.07,-.025,.045,.04)+gauss(p[0],p[1],.07,-.025,.045,.04));
    const eye=front*(gauss(p[0],p[1],-.05,.014,.04,.018)+gauss(p[0],p[1],.05,.014,.04,.018));
    colors.push(1-.10*eye,.97-.12*cheek-.17*eye,.94-.15*cheek-.19*eye);
  }
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new THREE.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
function patchTri(parent,points,mat){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,.5,1],2));g.computeVertexNormals();
  const m=mesh(parent,g,mat);m.material.side=THREE.DoubleSide;return m;
}
function hairPatch(parent,c,beard=false) {
  const v=[],idx=[],nx=60,ny=18;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const phi=beard?(-1.42+i/nx*2.84):(-Math.PI+i/nx*Math.PI*2);
    const front=Math.cos(phi);
    let lo,hi;
    if(beard){lo=-1.42;hi=-.38+.23*Math.pow(Math.abs(Math.sin(phi)),1.4);}
    else {lo=.31+(c.portrait?.57:.43)*Math.max(0,front)+.07*Math.sin(phi*2+c.hairStyle)-.30*Math.max(0,-front);hi=1.565;}
    const lat=lo+(hi-lo)*j/ny;
    v.push(...facePoint(phi,lat,c,beard?.0045:.008+Math.sin(j/ny*Math.PI)*.012));
  }
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,a+1,b,b,a+1,b+1);}
  const g=new THREE.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();
  const m=mesh(parent,g,material(c.hair,.91));m.material.side=THREE.DoubleSide;
  // Fine strands follow the surface, batched into one line geometry.
  const lines=[];
  for(let k=0;k<(beard?230:320);k++){
    const rand=n=>{const x=Math.sin(n*127.1+31.7)*43758.5453;return x-Math.floor(x)};
    const phi=beard?(-1.36+rand(k+1)*2.72):(-Math.PI+rand(k+1)*Math.PI*2);
    const lo=beard?-1.34:.34+.43*Math.max(0,Math.cos(phi))+.11*Math.sin(phi*2+c.hairStyle)-.30*Math.max(0,-Math.cos(phi));
    const hi=beard?-.40+.20*Math.abs(Math.sin(phi)):1.52;
    const lat=lo+rand(k+700)*(hi-lo);
    const p=facePoint(phi,lat,c,beard?.006:.022);
    const q=facePoint(phi+(beard?.018:.045)*(1+c.hairStyle*.2),Math.max(-1.5,lat-(beard?.075:.08)),c,beard?.006:.022);
    lines.push(...p,...q);
  }
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
  const color=new THREE.Color(c.hair).lerp(new THREE.Color('#d3c9bc'),.22);
  parent.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color,transparent:true,opacity:.52})));
}
export const presets = [
  {id:'atlas',name:'Atlas · instrutor',skin:'#a96d4c',hair:'#25201e',outfit:'#43545d',glove:'#cbd46b',faceWidth:1.08,hairStyle:0,beard:0,build:1.12},
  {id:'vale',name:'Vale · piloto',skin:'#e6ad86',hair:'#513526',outfit:'#304c59',glove:'#d17947',faceWidth:.94,hairStyle:2,beard:0,build:.94},
  {id:'nox',name:'Nox · técnico',skin:'#80533d',hair:'#181818',outfit:'#574454',glove:'#d7a957',faceWidth:1.02,hairStyle:1,beard:1,build:1.02},
  {id:'lula',name:'Lula · sátira virtual',portrait:'lula',skin:'#c48d70',hair:'#b8b4a9',outfit:'#2e435b',glove:'#c6a759',faceWidth:1.16,hairStyle:1,beard:1,build:1.04},
  {id:'bolsonaro',name:'Bolsonaro · sátira virtual',portrait:'bolsonaro',skin:'#c08d71',hair:'#55514b',outfit:'#273747',glove:'#c6a759',faceWidth:1.02,hairStyle:2,beard:0,build:.98}
];
export function createAvatar(config) {
  const c={skin:'#c58c68',hair:'#433129',outfit:'#394b54',glove:'#b8c565',faceWidth:1,hairStyle:0,beard:0,build:1,...config};
  const root=new THREE.Group(),body=new THREE.Group(),head=new THREE.Group();
  const upper=new THREE.Group();upper.position.y=.84;body.position.y=-.84;
  root.add(upper);upper.add(body);body.add(head);head.position.y=c.portrait?1.515:1.55;
  const skin=material(c.skin,.79),cloth=material(c.outfit,.88),trim=material(new THREE.Color(c.outfit).multiplyScalar(.68).getHex(),.85);
  skin.bumpMap=grainTexture();skin.bumpScale=.0025;
  cloth.bumpMap=grainTexture();cloth.bumpScale=.008;
  const dark=material('#24262a',.7),lip=material('#85594c',.87);
  const w=c.build;
  rings(body,[[.76,.17*w,.12],[.82,.19*w,.14],[1.05,.17*w,.12],[1.30,.245*w,.145],[1.43,.26*w,.13],[1.48,.13*w,.105]],cloth);
  if(c.portrait){
    organicLimb(body,[[0,1.42,-.012],[0,1.49,-.012],[0,1.57,-.018],[0,1.60,-.02]],[.088,.075,.064,.068],skin);
  }else if(c.id!=='atlas')limb(body,[0,1.42,0],[0,1.60,0],.082,.073,skin);
  const h=new THREE.Group();head.add(h);h.position.y=.17;
  const faceMat=skin.clone();faceMat.vertexColors=true;faceMat.userData.transient=true;
  const face=mesh(h,faceGeometry(c),faceMat);face.userData.faceSurface=true;
  if(c.portrait){
    portraitTexture(c.portrait,c.skin,c.faceWidth).then(texture=>{
      if(!texture||faceMat.userData.disposed)return;
      faceMat.map=texture;faceMat.color.set(0xffffff);faceMat.vertexColors=false;faceMat.needsUpdate=true;
    }).catch(e=>console.warn('Retrato indisponível',e));
  }
  for(const s of [-1,1]){
    oval(h,skin,[s*.135*c.faceWidth,-.009,0],[.025,.044,.021]);
    oval(h,material('#a16b55'),[s*.151*c.faceWidth,-.012,.01],[.009,.021,.007],true);
    if(c.portrait)continue;
    const eye=new THREE.Group();eye.position.set(s*.053,.031,.122);h.add(eye);eye.name='eye';
    oval(eye,material('#bdb3a7',.44),[0,0,0],[.024,.0085,.010],true);
    oval(eye,material('#453b32',.34),[0,0,.008],[.008,.0078,.004],true);
    oval(eye,material('#161b1a',.3),[0,0,.011],[.0038,.005,.0025],true);
    tube(h,[[s*.027,.036,.131],[s*.052,.046,.134],[s*.081,.036,.120]],.0035,skin,10);
    tube(h,[[s*.025,.061,.137],[s*.053,.069,.135],[s*.089,.058,.115]],.006,material(c.hair,.95),12);
    oval(h,material('#71483c'),[s*.017,-.035,.168],[.009,.005,.004],true);
  }
  if(!c.portrait)tube(h,[[-.037,-.072,.121],[0,-.077,.134],[.037,-.072,.121]],.0038,lip,14);
  hairPatch(h,c);
  if(c.hairStyle===2&&!c.portrait){
    oval(h,material(c.hair,.94),[0,-.07,-.115],[.112,.18,.052]);
    for(const s of [-1,1])oval(h,material(c.hair,.94),[s*.117,-.038,-.046],[.031,.11,.055],true);
  }
  if(c.beard&&!c.portrait){
    hairPatch(h,c,true);
    for(const s of [-1,1]){
      const st=oval(h,material(c.hair,.94),[s*.024,-.052,.150],[.031,.009,.009],true);
      st.rotation.z=s*-.12;
    }
  }
  // Swept locks soften the hairline silhouette.
  for(let i=0;i<(c.portrait?0:11);i++){
    const x=(i-5)*.020,y=.134+Math.cos(i*.38)*.008;
    const lock=oval(h,material(c.hair,.94),[x,y,.073-Math.abs(x)*.14],[.026,.029,.032],true);
    lock.rotation.z=-.32-c.hairStyle*.09;
  }
  const armJoints=[];
  for(const s of [-1,1]){
    const shoulder=[s*.245*w,1.39,0],elbow=[s*.30*w,1.13,-.015],wrist=[s*.28*w,.91,.07];
    const joint=new THREE.Group(),arm=new THREE.Group();joint.position.set(...shoulder);arm.position.set(...shoulder).negate();
    body.add(joint);joint.add(arm);joint.userData.side=s;armJoints.push(joint);
    organicLimb(arm,[[s*.15*w,1.41,0],shoulder,[s*.29*w,1.25,-.015],elbow,[s*.30*w,1.02,.025],wrist],[.065*w,.087*w,.073*w,.068*w,.064*w,.049*w],cloth);
    tube(arm,[[s*.245*w,.93,.075],[s*.28*w,.92,.118],[s*.32*w,.93,.075]],.006,trim,10);
    oval(arm,skin,[s*.28*w,.858,.075],[.046,.081,.036]);
    for(let i=0;i<4;i++)oval(arm,skin,[s*.28*w+(i-1.5)*.018,.822,.08],[.010,.046,.012],true);
    const hip=[s*.106*w,.81,0],knee=[s*.11*w,.43,.025],ankle=[s*.11*w,.10,0];
    organicLimb(root,[hip,[s*.11*w,.62,0],knee,[s*.11*w,.27,-.015],ankle],[.105*w,.095*w,.071*w,.066*w,.05*w],trim);
    box(root,dark,[s*.11*w,.075,.062],[.125,.13,.27],.05);
  }
  // Jacket seams and collar.
  tube(body,[[0,.84,.142],[0,1.1,.127],[0,1.42,.14]],.004,trim);
  for(const s of [-1,1])tube(body,[[s*.065,1.48,.086],[s*.12,1.40,.12],[s*.052,1.29,.145]],.012,trim,10);
  for(const s of [-1,1]){
    patchTri(body,[[s*.066,1.47,.098],[s*.145,1.39,.132],[s*.025,1.23,.15]],trim);
    tube(body,[[s*.075,1.21,.142],[s*.15,1.22,.131],[s*.20,1.23,.11]],.0035,trim,10);
    tube(body,[[s*.21,1.42,.055],[s*.26*w,1.38,.07],[s*.28*w,1.31,.07]],.003,trim,10);
  }
  for(let i=0;i<4;i++)oval(body,dark,[.007,1.04+i*.066,.137],[.007,.007,.004],true);
  if(c.portrait){
    const shirt=material('#b8c2c5',.91);
    patchTri(body,[[-.071,1.474,.11],[.071,1.474,.11],[0,1.205,.162]],shirt);
    for(const s of [-1,1]){
      patchTri(body,[[s*.01,1.464,.123],[s*.073,1.47,.115],[s*.045,1.388,.153]],shirt);
    }
    const tie=box(body,material(c.id==='lula'?'#687d69':'#414d62'),[0,1.335,.154],[.029,.23,.017],.008);
    tie.rotation.z=.025;
  }
  root.userData={body,upper,head,armJoints,eyes:[],config:c};
  h.traverse(o=>{if(o.name==='eye')root.userData.eyes.push(o)});
  return root;
}
export function createGlove(config,side) {
  const root=new THREE.Group(),hand=new THREE.Group();root.add(hand);
  const leather=material(config.glove||'#48574e',.64,.04);
  const panel=material('#283136',.63,.06),seam=material('#b2b7ad',.8),sleeve=material(config.outfit||'#43545d',.91);
  leather.bumpMap=grainTexture();leather.bumpScale=.003;
  panel.bumpMap=grainTexture();panel.bumpScale=.002;
  // Local fist points along -Z, with the wrist and sleeve toward the camera.
  oval(hand,leather,[0,0,-.015],[.091,.062,.112]);
  box(hand,panel,[0,.040,.002],[.145,.047,.117],.026);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.044,z=-.094+Math.abs(i-1.3)*.008;
    oval(hand,leather,[x,.026,z],[.026,.045,.050],true);
    oval(hand,leather,[x,-.015,z-.025],[.024,.035,.030],true);
    tube(hand,[[x-.014,.057,z-.015],[x,.066,z-.020],[x+.014,.057,z-.015]],.0018,seam,8);
  }
  oval(hand,leather,[-side*.077,-.010,-.037],[.033,.043,.068],true);
  oval(hand,leather,[-side*.060,-.032,-.075],[.028,.030,.041],true);
  box(hand,panel,[0,0,.091],[.146,.108,.099],.025);
  box(hand,leather,[0,.054,.09],[.11,.016,.07],.012);
  for(const s of [-1,1]){
    tube(hand,[[s*.059,.058,.052],[s*.071,.057,.012],[s*.066,.057,-.042]],.0018,seam,12);
    tube(hand,[[s*.063,.043,.117],[s*.068,.049,.090],[s*.062,.055,.062]],.0016,seam,10);
  }
  return root;
}
