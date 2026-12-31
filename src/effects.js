import * as THREE from 'three';

export function crackTexture(){
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  const grad=x.createRadialGradient(128,128,2,128,128,104);
  grad.addColorStop(0,'#121818c0');grad.addColorStop(.24,'#20282776');grad.addColorStop(1,'#222a2900');
  x.fillStyle=grad;x.fillRect(0,0,256,256);
  let seed=231;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<13;i++){
    let a=i/13*Math.PI*2+rand()*.2,r=8,px=128+Math.cos(a)*r,py=128+Math.sin(a)*r;
    x.beginPath();x.moveTo(px,py);
    for(let j=0;j<4;j++){
      r+=10+rand()*13;a+=(rand()-.5)*.36;
      px=128+Math.cos(a)*r;py=128+Math.sin(a)*r;x.lineTo(px,py);
    }
    x.strokeStyle='#171e1ee0';x.lineWidth=1+rand()*1.7;x.stroke();
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
export function createEffects(scene){
  const count=170,particles=[],dummy=new THREE.Object3D(),color=new THREE.Color();
  const pm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85});
  const inst=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),pm,count);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);inst.frustumCulled=false;scene.add(inst);
  for(let i=0;i<count;i++){particles.push({life:0,p:new THREE.Vector3(),v:new THREE.Vector3(),spin:0});dummy.scale.setScalar(0);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix)}
  let cursor=0;const marks=[],tex=crackTexture();
  const markMat=new THREE.MeshStandardMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,roughness:1});
  function impact(point,normal,kind='wall',power=.5){
    const n=normal.clone().normalize(),amount=Math.round(kind==='target'?2+power*5:12+power*27);
    for(let j=0;j<amount;j++){
      const p=particles[cursor];cursor=(cursor+1)%count;
      p.p.copy(point).addScaledVector(n,.025);
      p.v.set((Math.random()-.5)*2.6,(Math.random()-.25)*2.5,(Math.random()-.5)*2.6).addScaledVector(n,1+Math.random()*2.7);
      p.life=p.max=.30+Math.random()*.65;p.size=(.008+Math.random()*.019)*(kind==='target'?.24:1);p.spin=Math.random()*12;
      color.set(kind==='target'?'#d1b88e':Math.random()>.5?'#a7aaa0':'#777e76');inst.setColorAt((cursor+count-1)%count,color);
    }
    if(kind!=='target'){
      const mark=new THREE.Mesh(new THREE.PlaneGeometry(.27+power*.24,.27+power*.24),markMat);
      mark.position.copy(point).addScaledVector(n,.008);
      mark.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);mark.rotateZ(Math.random()*Math.PI*2);
      scene.add(mark);marks.push(mark);
      if(marks.length>60){const old=marks.shift();scene.remove(old);old.geometry.dispose()}
    }
    if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
  }
  function update(dt){
    particles.forEach((p,i)=>{
      if(p.life>0){
        p.life-=dt;p.v.y-=7*dt;p.p.addScaledVector(p.v,dt);
        if(p.p.y<.015){p.p.y=.015;p.v.y=Math.abs(p.v.y)*.32;p.v.x*=.8;p.v.z*=.8}
        dummy.position.copy(p.p);dummy.rotation.set(p.spin,p.spin*.7,p.spin*.4);dummy.scale.setScalar(p.size*Math.max(0,p.life/p.max));p.spin+=dt*9;
      }else{dummy.position.set(0,-20,0);dummy.scale.setScalar(0)}
      dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate=true;
  }
  function clear(){marks.forEach(m=>{scene.remove(m);m.geometry.dispose()});marks.length=0;particles.forEach(p=>p.life=0)}
  return {impact,update,clear};
}
export class ImpactAudio{
  constructor(){this.ctx=null;this.volume=.55}
  unlock(){try{this.ctx ||= new (window.AudioContext||window.webkitAudioContext)();if(this.ctx.state==='suspended')this.ctx.resume()}catch{}}
  play(kind,power){
    if(!this.ctx||this.volume<=0)return;
    const c=this.ctx,t=c.currentTime,vol=this.volume*(.23+power*.32);
    if(kind==='air'){
      const b=c.createBuffer(1,Math.floor(c.sampleRate*.13),c.sampleRate),d=b.getChannelData(0);
      for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/d.length)**2;
      const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
      s.buffer=b;f.type='bandpass';f.frequency.value=850+power*450;g.gain.value=vol*.24;
      s.connect(f);f.connect(g);g.connect(c.destination);s.start();return;
    }
    const osc=c.createOscillator(),g=c.createGain();osc.type='sine';osc.frequency.setValueAtTime(115+power*55,t);osc.frequency.exponentialRampToValueAtTime(36,t+.15);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.19);osc.connect(g);g.connect(c.destination);osc.start(t);osc.stop(t+.2);
    const buf=c.createBuffer(1,Math.floor(c.sampleRate*.095),c.sampleRate),data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);
    const src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain();src.buffer=buf;filter.type='lowpass';filter.frequency.value=kind==='target'?950:2200;
    gain.gain.value=vol*.7;src.connect(filter);filter.connect(gain);gain.connect(c.destination);src.start();
  }
}
