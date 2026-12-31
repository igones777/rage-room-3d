import * as THREE from 'three';
import {createAvatar,createGlove,presets,material} from './models.js';
import {buildRoom} from './room.js';
import {createEffects,ImpactAudio} from './effects.js';
import {loadState,saveState,loadGlb,disposeObject} from './storage.js';
import {createUI} from './ui.js';
import {attachScan} from './scan.js';
import {createBruises} from './bruises.js';

const $=id=>document.getElementById(id);
let toastTimer;
function toast(text){
  $('toast').textContent=text;$('toast').classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2600);
}
function fail(e){
  $('error').classList.remove('hidden');$('errorDetail').textContent=e?.message||String(e);
  console.error(e);
}

try{start()}catch(e){fail(e)}
function start(){
  const state=loadState(),canvas=$('world');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#737b75');scene.fog=new THREE.FogExp2('#65716b',.022);
  const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.045,55);
  camera.rotation.order='YXZ';scene.add(camera);
  const room=buildRoom(scene),fx=createEffects(scene),audio=new ImpactAudio(),bruises=createBruises();
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
  const shadowCtx=shadowCanvas.getContext('2d'),gradient=shadowCtx.createRadialGradient(64,64,5,64,64,62);
  gradient.addColorStop(0,'rgba(0,0,0,.65)');gradient.addColorStop(.46,'rgba(0,0,0,.32)');gradient.addColorStop(1,'rgba(0,0,0,0)');
  shadowCtx.fillStyle=gradient;shadowCtx.fillRect(0,0,128,128);
  const contactShadow=new THREE.Mesh(new THREE.PlaneGeometry(1.25,.85),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,opacity:.72
  }));
  contactShadow.rotation.x=-Math.PI/2;contactShadow.position.y=.014;scene.add(contactShadow);
  const targetBase=new THREE.Vector3(0,0,-.25),displacement=new THREE.Vector3(),velocity=new THREE.Vector3();
  const lean=new THREE.Vector3(),leanVel=new THREE.Vector3();
  const headRecoil=new THREE.Vector3(),headVelocity=new THREE.Vector3(),armRecoil=new THREE.Vector3();
  const cameraKick=new THREE.Vector2(),kickVelocity=new THREE.Vector2();
  let hitStop=0;
  let target=null,targetMeshes=[],targetRequest=0;
  const playerPos=new THREE.Vector3(0,1.62,1.50);
  let yaw=0,pitch=0,playing=false,hadLock=false,elapsed=0,stepPhase=0;
  let hits=0,combo=0,record=0,lastHit=-10,nextSide=-1,chargeDisplay=0,shake=0;
  const swings=new Map(),pending=new Map();
  try{record=Number(localStorage.getItem('rage-room-record')||0)||0}catch{}
  $('record').textContent=record;
  const keys=new Set(),charges=new Map(),ray=new THREE.Raycaster(),center=new THREE.Vector2(0,0);
  const hands=new THREE.Group();camera.add(hands);
  let left,right,sleeves=[];
  const sleeveRows=18,sleeveSides=18;
  function makeSleeve(){
    const g=new THREE.BufferGeometry(),idx=[],n=(sleeveRows+1)*(sleeveSides+1);
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));
    const uv=[];
    for(let i=0;i<=sleeveRows;i++)for(let j=0;j<=sleeveSides;j++)uv.push(j/sleeveSides,i/sleeveRows);
    for(let i=0;i<sleeveRows;i++)for(let j=0;j<sleeveSides;j++){
      const a=i*(sleeveSides+1)+j,b=a+sleeveSides+1;idx.push(a,a+1,b,b,a+1,b+1);
    }
    g.setIndex(idx);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    const m=new THREE.Mesh(g,material(state.player.outfit,.89));m.frustumCulled=false;return m;
  }
  function shapeSleeve(m,shoulder,wrist,side){
    const mid=shoulder.clone().lerp(wrist,.5);mid.x+=side*.12;mid.y-=.105;
    const pos=m.geometry.attributes.position,axis=new THREE.Vector3(1,0,0);
    for(let i=0;i<=sleeveRows;i++){
      const t=i/sleeveRows,u=1-t;
      const p=shoulder.clone().multiplyScalar(u*u).addScaledVector(mid,2*u*t).addScaledVector(wrist,t*t);
      const tangent=mid.clone().sub(shoulder).multiplyScalar(u).addScaledVector(wrist.clone().sub(mid),t).normalize();
      const n=new THREE.Vector3().crossVectors(tangent,axis).normalize(),b=new THREE.Vector3().crossVectors(tangent,n).normalize();
      const radius=.098*(1-t)+.064*t+.008*Math.sin(Math.PI*t);
      for(let j=0;j<=sleeveSides;j++){
        const a=j/sleeveSides*Math.PI*2,q=p.clone().addScaledVector(n,Math.cos(a)*radius).addScaledVector(b,Math.sin(a)*radius*.92);
        pos.setXYZ(i*(sleeveSides+1)+j,q.x,q.y,q.z);
      }
    }
    pos.needsUpdate=true;m.geometry.computeVertexNormals();
  }
  function playerChanged(){
    if(left){hands.remove(left);disposeObject(left)}
    if(right){hands.remove(right);disposeObject(right)}
    for(const sleeve of sleeves){hands.remove(sleeve);sleeve.geometry.dispose()}
    sleeves=[-1,1].map(()=>{
      const m=makeSleeve();
      hands.add(m);return m;
    });
    left=createGlove(state.player,-1);right=createGlove(state.player,1);
    hands.add(left,right);hands.visible=playing;
  }
  function selected(){return [...presets,...state.custom].find(c=>c.id===state.targetId)||presets[0]}
  async function targetChanged(){
    const config=selected(),request=++targetRequest;
    bruises.clear();
    if(target){scene.remove(target);disposeObject(target);target=null}
    targetMeshes=[];
    let obj;
    try{
      obj=config.glbId?await loadGlb(config.glbId):createAvatar(config);
      if(config.id==='atlas'&&!config.glbId){try{await attachScan(obj)}catch(e){console.warn('Cabeça digitalizada indisponível; usando modelo procedural.',e)}}
    }
    catch(e){toast('Modelo indisponível. Usando Atlas.');obj=createAvatar(presets[0])}
    if(request!==targetRequest){disposeObject(obj);return}
    target=obj;target.position.copy(targetBase);scene.add(target);
    target.traverse(o=>{if(o.isMesh)targetMeshes.push(o)});
    displacement.set(0,0,0);velocity.set(0,0,0);lean.set(0,0,0);leanVel.set(0,0,0);
    headRecoil.set(0,0,0);headVelocity.set(0,0,0);armRecoil.set(0,0,0);
    $('currentTarget').textContent=config.name;
  }
  function settingsChanged(){
    const s=state.settings,scale=s.quality==='low'?.8:s.quality==='medium'?Math.min(devicePixelRatio,1.15):Math.min(devicePixelRatio,1.65);
    renderer.setPixelRatio(scale);renderer.setSize(innerWidth,innerHeight);
    renderer.shadowMap.enabled=s.quality!=='low';renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    room.key.castShadow=s.quality!=='low';
    const n=s.quality==='high'?1024:512;
    if(room.key.shadow.mapSize.x!==n){room.key.shadow.mapSize.set(n,n);if(room.key.shadow.map){room.key.shadow.map.dispose();room.key.shadow.map=null}}
    audio.volume=s.volume;
  }
  function save(){if(!saveState(state))toast('Não foi possível salvar as preferências.')}
  const ui=createUI(state,{save,toast,playerChanged,targetChanged,settingsChanged});
  playerChanged();targetChanged();settingsChanged();
  function reset(){
    hits=0;combo=0;lastHit=-10;swings.clear();pending.clear();charges.clear();keys.clear();shake=0;bruises.clear();
    playerPos.set(0,1.62,1.50);yaw=0;pitch=0;stepPhase=0;chargeDisplay=0;
    displacement.set(0,0,0);velocity.set(0,0,0);lean.set(0,0,0);leanVel.set(0,0,0);
    headRecoil.set(0,0,0);headVelocity.set(0,0,0);armRecoil.set(0,0,0);
    cameraKick.set(0,0);kickVelocity.set(0,0);hitStop=0;
    fx.clear();$('hits').textContent='0';$('combo').textContent='0';
    $('chargeBar').style.width='0%';$('chargeValue').textContent='0%';
  }
  function play(){
    ui.close();playing=true;$('menu').classList.add('hidden');$('hud').classList.remove('hidden');hands.visible=true;
    audio.unlock();camera.position.copy(playerPos);camera.rotation.set(pitch,yaw,0,'YXZ');
    if(matchMedia('(pointer:fine)').matches&&canvas.requestPointerLock){
      try{const p=canvas.requestPointerLock();if(p?.catch)p.catch(()=>toast('Arraste para olhar ou use as setas.'))}
      catch{toast('Arraste para olhar ou use as setas.')}
    }
  }
  function pause(){
    if(!playing)return;
    playing=false;keys.clear();charges.clear();swings.clear();pending.clear();hands.visible=false;
    $('menu').classList.remove('hidden');$('hud').classList.add('hidden');
    if(document.pointerLockElement===canvas)document.exitPointerLock();
  }
  $('play').onclick=play;$('pause').onclick=pause;
  $('restart').onclick=()=>{reset();toast('Sessão reiniciada.')};
  document.addEventListener('pointerlockchange',()=>{
    const locked=document.pointerLockElement===canvas;
    if(hadLock&&!locked&&playing)pause();hadLock=locked;
  });
  function begin(id,side,alt=false){
    if(!playing||charges.has(id))return;
    audio.unlock();charges.set(id,{time:performance.now()/1000,side,alt});
  }
  function release(id){
    const c=charges.get(id);if(!c)return;
    charges.delete(id);
    if(!playing)return;
    const held=Math.min(1,Math.max(0,performance.now()/1000-c.time)/1.15);
    punch(c.side,c.alt,.38+held*.62);
  }
  function punch(side,alt=false,power=.38){
    if(!playing)return;
    const request={side,alt,power};
    if(swings.has(side)){pending.set(side,request);return}
    swings.set(side,{...request,t:0,hit:false,duration:alt?.24:.18});
    hits++;$('hits').textContent=hits;
  }
  function look(dx,dy){
    const s=.0021*state.settings.sensitivity;
    yaw-=dx*s;pitch=THREE.MathUtils.clamp(pitch-dy*s*(state.settings.invert?-1:1),-1.40,1.40);
  }
  let drag=null;
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(!playing)return;
    if(e.pointerType==='touch'){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY};
      canvas.setPointerCapture(e.pointerId);return;
    }
    if(document.pointerLockElement!==canvas)drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  // Mouse events also fire for the second button while the first is held.
  canvas.addEventListener('mousedown',e=>{
    if(!playing||![0,2].includes(e.button))return;
    e.preventDefault();begin('mouse'+e.button,e.button===2?1:-1,e.button===2);
  });
  document.addEventListener('mouseup',e=>release('mouse'+e.button));
  document.addEventListener('pointermove',e=>{
    if(!playing)return;
    if(document.pointerLockElement===canvas){look(e.movementX,e.movementY);return}
    if(drag&&e.pointerId===drag.id){
      look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
    }
  });
  document.addEventListener('pointerup',e=>{
    if(drag&&e.pointerId===drag.id){
      if(e.pointerType==='touch'&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<10){punch(nextSide);nextSide*=-1}
      drag=null;
    }
  });
  document.addEventListener('pointercancel',e=>{drag=null;charges.delete('mouse'+e.button)});
  document.addEventListener('keydown',e=>{
    if(!playing||e.target.matches?.('input,select,textarea'))return;
    const k=e.key.toLowerCase();
    if(['w','a','s','d','q','e','f','r','escape',' ','arrowleft','arrowright','arrowup','arrowdown'].includes(k))e.preventDefault();
    keys.add(k);if(e.repeat)return;
    if(k==='q')begin('q',-1);
    if(k==='e')begin('e',1,true);
    if(k===' '){punch(nextSide);nextSide*=-1}
    if(k==='f'){punch(-1);punch(1,true)}
    if(k==='r'){reset();toast('Sessão reiniciada.')}
    if(k==='escape'&&document.pointerLockElement!==canvas)pause();
  });
  document.addEventListener('keyup',e=>{const k=e.key.toLowerCase();keys.delete(k);if(k==='q'||k==='e')release(k)});
  window.addEventListener('blur',()=>{keys.clear();charges.clear();drag=null;if(playing)pause()});
  document.querySelectorAll('[data-move]').forEach(b=>{
    const k=b.dataset.move;
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k);audio.unlock()});
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>keys.delete(k));
  });
  for(const [id,side,alt] of [['touchHit',-1,false],['touchAlt',1,true]]){
    const b=$(id),key='touch'+id;
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);begin(key,side,alt)});
    b.addEventListener('pointerup',()=>release(key));b.addEventListener('pointercancel',()=>charges.delete(key));
  }
  function intersections(side=0){
    const aim=side?new THREE.Vector2(side*.017,0):center;
    ray.setFromCamera(aim,camera);ray.far=2.0;ray.near=.04;
    return ray.intersectObjects([...targetMeshes,...room.surfaces,...room.props],false)[0];
  }
  function impact(swing){
    const hit=intersections(swing.side),power=swing.power;
    if(!hit){combo=0;$('combo').textContent=0;audio.play('air',power);return}
    const isTarget=targetMeshes.includes(hit.object),isProp=room.props.includes(hit.object);
    const kind=isTarget?'target':isProp?'prop':'wall';
    const normal=hit.face?hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)):new THREE.Vector3(0,1,0);
    if(normal.dot(ray.ray.direction)>0)normal.negate();
    fx.impact(hit.point,normal,kind,power);audio.play(kind,power);
    if(isTarget){
      bruises.add(hit,normal,power,target?.userData.head);
      combo=elapsed-lastHit<1.45?combo+1:1;lastHit=elapsed;$('combo').textContent=combo;
      const dir=ray.ray.direction.clone();dir.y=0;dir.normalize();
      const height=hit.point.y;
      const impulse=1.1+power*2.5;
      velocity.addScaledVector(dir,impulse);
      const lever=hit.point.clone().sub(target.position);lever.y=height-.98;
      const torque=lever.cross(dir.clone().multiplyScalar(impulse));
      leanVel.x+=torque.x*1.35;leanVel.y+=torque.y*2.2+swing.side*power*.8;
      leanVel.z+=torque.z*1.1;
      if(height>1.40){headVelocity.x-=power*5;headVelocity.y+=swing.side*power*4}
      armRecoil.x+=power*3.3;armRecoil.y+=swing.side*power*2;
      hitStop=Math.max(hitStop,.008+power*.012);
      if(combo>record){record=combo;$('record').textContent=record;try{localStorage.setItem('rage-room-record',String(record))}catch{}}
    }else{combo=0;$('combo').textContent=0}
    if(isProp){hit.object.userData.dent=Math.min(.09,(hit.object.userData.dent||0)+power*.025)}
    if(state.settings.shake)shake=Math.min(1,shake+.25+power*.5);
    if(state.settings.shake){kickVelocity.x+=power*1.9;kickVelocity.y+=swing.side*power*.95}
    $('feedback').textContent=isTarget?(combo>1?'CONTATO ×'+combo:'CONTATO'):'IMPACTO';
    $('feedback').classList.remove('flash');void $('feedback').offsetWidth;$('feedback').classList.add('flash');
  }
  function move(dt){
    const speed=2.0,forward=(keys.has('w')?1:0)-(keys.has('s')?1:0),strafe=(keys.has('d')?1:0)-(keys.has('a')?1:0);
    const len=Math.hypot(forward,strafe)||1;
    const dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*strafe)/len*speed*dt;
    const dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*strafe)/len*speed*dt;
    function free(x,z){
      if(x<-5.5||x>5.5||z<-6.5||z>6.5)return false;
      if(Math.hypot(x-targetBase.x-displacement.x*.35,z-targetBase.z-displacement.z*.35)<.76)return false;
      return !room.solids.some(b=>x>b.min.x-.24&&x<b.max.x+.24&&z>b.min.z-.24&&z<b.max.z+.24);
    }
    if(free(playerPos.x+dx,playerPos.z))playerPos.x+=dx;
    if(free(playerPos.x,playerPos.z+dz))playerPos.z+=dz;
    if(forward||strafe)stepPhase+=dt*9;
    const turn=(keys.has('arrowleft')?1:0)-(keys.has('arrowright')?1:0);
    const tilt=(keys.has('arrowup')?1:0)-(keys.has('arrowdown')?1:0);
    yaw+=turn*dt*1.6;pitch=THREE.MathUtils.clamp(pitch+tilt*dt*1.4,-1.4,1.4);
    const bob=(forward||strafe)&&state.settings.shake?Math.sin(stepPhase)*.024:0;
    shake=Math.max(0,shake-dt*3.7);
    camera.position.copy(playerPos);camera.position.y+=bob;
    if(state.settings.shake){camera.position.x+=Math.sin(elapsed*91)*shake*.021;camera.position.y+=Math.cos(elapsed*78)*shake*.016}
    kickVelocity.addScaledVector(cameraKick,-115*dt).multiplyScalar(Math.exp(-12*dt));
    cameraKick.addScaledVector(kickVelocity,dt);
    camera.rotation.set(pitch+cameraKick.x*.038+(state.settings.shake?Math.sin(elapsed*75)*shake*.016:0),yaw,cameraKick.y*.025,'YXZ');
    return !!(forward||strafe);
  }
  function animateHands(dt,moving){
    let charge=0;
    for(const c of charges.values())charge=Math.max(charge,Math.min(1,(performance.now()/1000-c.time)/1.15));
    chargeDisplay=Math.max(charge,...[...swings.values()].map(s=>s.power));
    $('chargeBar').style.width=Math.round(chargeDisplay*100)+'%';$('chargeValue').textContent=Math.round(chargeDisplay*100)+'%';
    const bob=moving&&state.settings.shake?Math.sin(stepPhase)*.018:Math.sin(elapsed*1.8)*.005;
    for(const [hand,side] of [[left,-1],[right,1]]){
      const swing=swings.get(side),active=!!swing;
      const t=active?Math.min(1,swing.t/swing.duration):0;
      const ease=x=>{x=THREE.MathUtils.clamp(x,0,1);return x*x*(3-2*x)};
      const arc=t<.43?ease(t/.43):1-ease((t-.43)/.57);
      let handCharge=0;
      for(const c of charges.values())if(c.side===side)handCharge=Math.max(handCharge,Math.min(1,(performance.now()/1000-c.time)/1.15));
      const wind=active?0:handCharge*.09;
      hand.position.set(side*(.30-(active?arc*(swing.alt?.22:.24):0)+wind*.3),-.265+bob+(active?arc*.25:0),-.53-(active?arc*(.53+swing.power*.12):0)+wind);
      hand.rotation.set(-.12+(active?arc*.10:0),side*(-.15+(active&&swing.alt?arc*.55:0)),side*(.13+(active&&swing.alt?arc*.35:0)));
      hand.scale.setScalar(1.08);
      const wrist=new THREE.Vector3(0,-.01,.105).multiplyScalar(1.08).applyQuaternion(hand.quaternion).add(hand.position);
      const shoulder=new THREE.Vector3(side*.38,-.40,.10);
      const sleeve=sleeves[side<0?0:1];
      shapeSleeve(sleeve,shoulder,wrist,side);
      if(swing){
        swing.t+=dt;
        if(!swing.hit&&swing.t>=swing.duration*.43){swing.hit=true;camera.updateMatrixWorld(true);impact(swing)}
        if(swing.t>=swing.duration){
          swings.delete(side);
          const queued=pending.get(side);pending.delete(side);
          if(queued)punch(queued.side,queued.alt,queued.power);
        }
      }
    }
  }
  function animateTarget(dt){
    if(!target)return;
    const spring=(p,v,k,d)=>{v.addScaledVector(p,-k*dt);v.multiplyScalar(Math.exp(-d*dt));p.addScaledVector(v,dt)};
    spring(displacement,velocity,35,8);displacement.y=0;
    if(displacement.length()>.43){
      const n=displacement.clone().normalize();displacement.setLength(.43);
      const outward=velocity.dot(n);if(outward>0)velocity.addScaledVector(n,-outward*1.25);
    }
    spring(lean,leanVel,38,8.8);lean.clampScalar(-.43,.43);
    spring(headRecoil,headVelocity,105,11);headRecoil.clampScalar(-.38,.38);
    armRecoil.multiplyScalar(Math.exp(-5.5*dt));
    target.position.copy(targetBase).addScaledVector(displacement,target.userData.upper?.35:1);
    contactShadow.position.x=target.position.x;contactShadow.position.z=target.position.z+.04;
    if(target.userData.upper){
      target.userData.upper.rotation.set(lean.x,lean.y,lean.z);
    }else target.rotation.set(lean.x,lean.y,lean.z);
    if(target.userData.mixer)target.userData.mixer.update(dt);
    if(target.userData.head){
      target.userData.head.rotation.y=Math.sin(elapsed*.9)*.035+lean.y*.22+headRecoil.y;
      target.userData.head.rotation.x=lean.x*.25+headRecoil.x;
      const blink=(elapsed%4.6)>4.48?.1:1;
      target.userData.eyes.forEach(e=>e.scale.y=blink);
    }
    target.userData.armJoints?.forEach(j=>{
      const s=j.userData.side;j.rotation.x=armRecoil.x*.21;j.rotation.z=s*.035*Math.abs(armRecoil.x)+armRecoil.y*.10;
    });
    room.props.forEach(o=>{const d=o.userData.dent||0;o.scale.y=1-d;o.scale.x=1+d*.25;o.scale.z=1+d*.25});
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();settingsChanged();
  }
  window.addEventListener('resize',resize);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();toast('Contexto gráfico perdido. Recarregue a página.')});
  reset();
  let prev=performance.now()/1000;
  function frame(now){
    requestAnimationFrame(frame);
    const time=now/1000,dt=Math.min(.045,Math.max(0,time-prev));prev=time;elapsed+=dt;
    const motionDt=hitStop>0?dt*.13:dt;hitStop=Math.max(0,hitStop-dt);
    animateTarget(motionDt);fx.update(dt);
    if(playing){
      const moving=move(dt);animateHands(dt,moving);
      if(combo&&elapsed-lastHit>=1.45){combo=0;$('combo').textContent=0}
      camera.updateMatrixWorld(true);
      const ready=intersections();$('crosshair').classList.toggle('ready',!!ready&&targetMeshes.includes(ready.object));
    }else{
      const t=Math.sin(elapsed*.16)*.08;
      camera.position.set(-1.12+t,1.62,3.20);
      camera.lookAt(-.70,1.24,-.15);
    }
    hands.visible=playing;renderer.render(scene,camera);ui.renderPreview(dt);
  }
  requestAnimationFrame(frame);
}
