import * as THREE from 'three';
import {createAvatar,presets} from './models.js';
import {defaults,modelStore,loadGlb,disposeObject} from './storage.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
export function createUI(state,callbacks){
  const panel=$('panel'),body=$('panelBody');
  let preview=null,previewRoot=null,previewScene,previewCamera,previewRenderer,previewSpin=0;
  function endPreview(){
    if(previewRoot){disposeObject(previewRoot);previewRoot=null}
    if(previewRenderer){previewRenderer.dispose();previewRenderer=null}
    preview=null;
  }
  function open(title,html){
    endPreview();$('panelTitle').textContent=title;body.innerHTML=html;
    if(!panel.open)panel.showModal();
  }
  function close(){if(panel.open)panel.close()}
  $('closePanel').onclick=close;panel.addEventListener('close',endPreview);
  function startPreview(config){
    endPreview();const canvas=$('preview');if(!canvas)return;
    try{
      previewRenderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
      previewRenderer.setPixelRatio(Math.min(devicePixelRatio,1.5));previewRenderer.setSize(150,170,false);
      previewRenderer.toneMapping=THREE.ACESFilmicToneMapping;previewRenderer.toneMappingExposure=1.2;
      previewScene=new THREE.Scene();previewCamera=new THREE.PerspectiveCamera(38,150/170,.1,20);
      previewCamera.position.set(0,1.2,3.1);previewCamera.lookAt(0,1,0);
      previewScene.add(new THREE.HemisphereLight('#d8eee9','#59655e',2.3));
      const light=new THREE.DirectionalLight('#ffebcc',3);light.position.set(2,4,3);previewScene.add(light);
      preview=true;previewSpin=0;setPreview(config);
    }catch{endPreview()}
  }
  function setPreview(config){
    if(!previewRenderer)return;
    if(previewRoot){previewScene.remove(previewRoot);disposeObject(previewRoot)}
    previewRoot=createAvatar(config);previewScene.add(previewRoot);
  }
  function renderPreview(dt){
    if(!preview||!previewRenderer||!previewRoot)return;
    previewSpin+=dt*.45;previewRoot.rotation.y=Math.sin(previewSpin)*.55;
    previewRenderer.render(previewScene,previewCamera);
  }
  function editor(config,isPlayer=false,isNew=false){
    let draft={...defaults.player,...config};
    const imported=!!draft.glbId;
    open(isPlayer?'Personalizar personagem':isNew?'Novo alvo':'Editar alvo',
      '<div class="preview-wrap"><canvas id="preview"></canvas><div><strong>Prévia 3D</strong><p class="muted">As alterações aparecem na prévia. A aparência das mãos acompanha as cores das luvas e da roupa.</p></div></div>'+
      '<div class="panel-grid">'+(!isPlayer?'<div style="grid-column:1/-1"><label>Nome do alvo</label><input id="editName" maxlength="36" value="'+esc(draft.name||'Novo alvo')+'"></div>':'')+
      (imported?'<p class="muted">Modelo GLB importado. A aparência vem do arquivo.</p>':
      '<div><label>Pele</label><input type="color" id="skin" value="'+esc(draft.skin)+'"></div>'+
      '<div><label>Cabelo</label><input type="color" id="hair" value="'+esc(draft.hair)+'"></div>'+
      '<div><label>Roupa</label><input type="color" id="outfit" value="'+esc(draft.outfit)+'"></div>'+
      '<div><label>Luvas</label><input type="color" id="glove" value="'+esc(draft.glove)+'"></div>'+
      '<div><label>Estilo de cabelo</label><select id="hairStyle"><option value="0">Curto</option><option value="1">Penteado</option><option value="2">Lateral</option></select></div>'+
      '<div><label>Barba</label><select id="beard"><option value="0">Sem barba</option><option value="1">Com barba</option></select></div>'+
      '<div><label>Largura do rosto</label><input id="faceWidth" type="range" min=".82" max="1.25" step=".01" value="'+draft.faceWidth+'"></div>'+
      '<div><label>Biotipo</label><input id="build" type="range" min=".85" max="1.3" step=".01" value="'+draft.build+'"></div>')+
      '</div><div class="panel-actions"><button class="primary" id="saveEdit">Salvar</button><button id="cancelEdit">Cancelar</button></div>');
    if(imported){$('preview').style.display='none';body.querySelector('.preview-wrap strong').textContent='Modelo importado'}
    else{
      startPreview(draft);
      for(const key of ['skin','hair','outfit','glove','hairStyle','beard','faceWidth','build']){
        const el=$(key);el.value=draft[key];
        el.oninput=()=>{draft[key]=el.type==='range'||el.tagName==='SELECT'?Number(el.value):el.value;setPreview(draft)};
      }
    }
    $('cancelEdit').onclick=close;
    $('saveEdit').onclick=()=>{
      if(isPlayer){state.player=draft;callbacks.save();callbacks.playerChanged();close();callbacks.toast('Personagem salvo.');return}
      const name=$('editName').value.trim();if(!name){callbacks.toast('Informe um nome.');return}
      draft.name=name;draft.id=isNew?uid():draft.id;
      const i=state.custom.findIndex(c=>c.id===draft.id);
      if(i<0)state.custom.push(draft);else state.custom[i]=draft;
      state.targetId=draft.id;callbacks.save();callbacks.targetChanged();close();callbacks.toast('Alvo salvo.');
    };
  }
  function targets(){
    const all=[...presets,...state.custom];
    open('Escolher alvo','<p class="muted">Selecione um personagem virtual ou crie um modelo personalizado.</p><div class="target-list" id="targetList"></div><div class="panel-actions"><button class="primary" id="addTarget">+ Criar alvo</button><button id="importTarget">Importar GLB</button><input id="glbFile" type="file" accept=".glb" hidden style="display:none"></div>');
    const list=$('targetList');
    for(const c of all){
      const wrap=document.createElement('div'),b=document.createElement('button');
      b.className='target-card'+(c.id===state.targetId?' selected':'');
      const sw=document.createElement('i');sw.className='swatch';sw.style.background='linear-gradient(150deg,'+c.hair+' 0 24%,'+c.skin+' 25% 55%,'+c.outfit+' 56%)';
      const label=document.createElement('span');label.textContent=c.name;const sub=document.createElement('small');sub.textContent=c.id===state.targetId?'Selecionado':'Selecionar';label.append(sub);
      b.append(sw,label);b.onclick=()=>{state.targetId=c.id;callbacks.save();callbacks.targetChanged();close();callbacks.toast('Alvo selecionado.')};
      wrap.append(b);
      if(!presets.some(p=>p.id===c.id)){
        const edit=document.createElement('button');edit.textContent='Editar';edit.style.cssText='font-size:11px;padding:4px 8px;margin-top:4px';edit.onclick=()=>editor(c,false,false);wrap.append(edit);
      }
      list.append(wrap);
    }
    $('addTarget').onclick=()=>editor({...defaults.player,name:'Novo alvo'},false,true);
    $('importTarget').onclick=()=>$('glbFile').click();
    $('glbFile').onchange=async()=>{
      const f=$('glbFile').files[0];if(!f)return;
      if(!/\.glb$/i.test(f.name)||f.size>25*1024*1024){callbacks.toast('Escolha um GLB de até 25 MB.');return}
      callbacks.toast('Importando modelo…');
      try{
        const id=uid();await modelStore(id,f);const model=await loadGlb(id);disposeObject(model);
        editor({...defaults.player,name:f.name.replace(/\.glb$/i,''),glbId:id},false,true);
      }catch(e){callbacks.toast('Não foi possível importar o GLB. '+e.message)}
    };
  }
  function settings(){
    const s={...state.settings};
    open('Configurações','<div class="panel-grid">'+
      '<div><label>Qualidade gráfica</label><select id="quality"><option value="low">Leve</option><option value="medium">Média</option><option value="high">Alta</option></select></div>'+
      '<div><label>Sensibilidade do mouse</label><input id="sensitivity" type="range" min=".3" max="2.5" step=".1"></div>'+
      '<div><label>Volume dos impactos</label><input id="volume" type="range" min="0" max="1" step=".05"></div>'+
      '<div><label><input id="shake" type="checkbox"> Vibração da câmera</label><label><input id="invert" type="checkbox"> Inverter eixo vertical</label></div>'+
      '</div><div class="panel-actions"><button class="primary" id="saveSettings">Salvar</button><button id="defaultSettings">Padrão</button><button id="cancelSettings">Cancelar</button></div>'+
      '<p class="muted">Qualidade leve reduz resolução e desativa sombras dinâmicas.</p>');
    $('quality').value=s.quality;$('sensitivity').value=s.sensitivity;$('volume').value=s.volume;$('shake').checked=s.shake;$('invert').checked=s.invert;
    $('defaultSettings').onclick=()=>{const d=defaults.settings;$('quality').value=d.quality;$('sensitivity').value=d.sensitivity;$('volume').value=d.volume;$('shake').checked=d.shake;$('invert').checked=d.invert};
    $('saveSettings').onclick=()=>{state.settings={quality:$('quality').value,sensitivity:Number($('sensitivity').value),volume:Number($('volume').value),shake:$('shake').checked,invert:$('invert').checked};callbacks.save();callbacks.settingsChanged();close();callbacks.toast('Configurações salvas.')};
    $('cancelSettings').onclick=close;
  }
  $('customPlayer').onclick=()=>editor(state.player,true);
  $('selectTarget').onclick=targets;$('settings').onclick=settings;
  $('credits').onclick=()=>open('Créditos',
    '<p class="muted">Cabeça digitalizada do alvo Atlas</p><p>Infinite, 3D Head Scan, de Lee Perry-Smith / Infinite-Realities, baseado em trabalho da TripleGangers. Licença <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>. Modelo redimensionado e material adaptado.</p>'+
    '<p><a href="https://github.com/mrdoob/three.js/tree/r188/examples/models/gltf/LeePerrySmith" target="_blank" rel="noopener">Arquivos e licença originais</a></p>'+
    '<p class="muted">Retratos dos alvos satíricos</p><p>Lula — Ricardo Stuckert / Palácio do Planalto. Bolsonaro — Alan Santos / Palácio do Planalto. Fotos sob <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener">CC BY 2.0</a>, adaptadas e projetadas em rostos 3D procedurais.</p>'+
    '<p><a href="https://commons.wikimedia.org/wiki/File:Foto_oficial_de_Luiz_In%C3%A1cio_Lula_da_Silva_(rosto).jpg" target="_blank" rel="noopener">Foto de Lula</a> · <a href="https://commons.wikimedia.org/wiki/File:Jair_Bolsonaro,_Presidente_da_Rep%C3%BAblica_Federativa_do_Brasil_(cropped).jpg" target="_blank" rel="noopener">Foto de Bolsonaro</a></p>'+
    '<p class="muted">Renderização com Three.js, licença MIT. A inclusão do modelo não implica endosso do autor.</p>');
  return {renderPreview,close};
}
