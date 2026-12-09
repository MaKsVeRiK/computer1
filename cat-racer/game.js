'use strict';
(async() => {
  const $ = id => document.getElementById(id);
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const mod = (n,d) => ((n%d)+d)%d;
  const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
  const lerp = (a,b,t) => a+(b-a)*t;
  const storeKey = 'pawshift-v1';
  let save = {language:null,cat:0,track:3,difficulty:0,credits:1500,names:{},upgrades:{},records:{},sound:false,steeringSensitivity:1,standingsVisible:true};
  try {const loaded=window.PawDesktop?await window.PawDesktop.loadProgress():JSON.parse(localStorage.getItem(storeKey));if(loaded&&typeof loaded==='object')save={...save,...PAW_SAVE.normalize(loaded)};}catch(e){if(window.PawDesktop){$('fatalMessage').textContent='Не удалось загрузить сохранение. Закрой и снова открой приложение.';$('fatal').classList.remove('hidden');return;}}
  save.cat=clamp(Number(save.cat)||0,0,CATS.length-1);save.track=clamp(Number(save.track)||0,0,TRACKS.length-1);save.difficulty=clamp(Number(save.difficulty)||0,0,2);
  save.credits=Math.max(0,Number(save.credits)||0);
  save.steeringSensitivity=clamp(Number.isFinite(Number(save.steeringSensitivity))?Number(save.steeringSensitivity):1,.5,2);
  save.standingsVisible=save.standingsVisible!==false;
  for(const key of ['names','upgrades','records'])if(!save[key]||typeof save[key]!=='object')save[key]={};
  if(save.layoutVersion!==2){save.records={};save.layoutVersion=2;}
  let lang=['en','uk','ru'].includes(save.language)?save.language:'ru';
  let tab='cats',mode='garage',scene,camera,renderer,garageGroup,raceGroup,displayCat,player,race=null,track=null;
  let lastTime=performance.now(),elapsed=0,toastTimer,messageTimer=0,garageAngle=0,held={},sound=null;
  const t=k=>TEXT[lang][window.PawDesktop&&k==='webglError'?'desktopWebglError':k]||k;
  const named=o=>o.name[lang];
  const photoSrc=id=>window.PAW_PHOTOS?.[id]||'assets/cats/cat-'+id+'.jpg';
  const persist=()=>{try{localStorage.setItem(storeKey,JSON.stringify(save));}catch(e){}if(window.PawDesktop)window.PawDesktop.saveProgress(save).then(result=>{if(!result.ok)toast(t('saveFailed'));}).catch(()=>toast(t('saveFailed')));};
  const upgrades=id=>save.upgrades[id]||[0,0,0];
  function perf(id){const c=CATS[id],u=upgrades(id);return {...c,speed:c.speed*(1+u[1]*.045),accel:c.accel*(1+u[1]*.07),grip:c.grip*(1+u[0]*.085),nitro:c.nitro+u[2]*.045,capacity:100+u[2]*15};}
  const fmt=s=>{const m=Math.floor(s/60);return String(m).padStart(2,'0')+':'+(s%60).toFixed(3).padStart(6,'0');};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const flagIcon=code=>`<svg class="flag" data-flag="${code}" viewBox="0 0 60 40" aria-hidden="true">${code==='uk'?'<path fill="#0057b7" d="M0 0h60v20H0z"/><path fill="#ffd700" d="M0 20h60v20H0z"/>':code==='ru'?'<path fill="#fff" d="M0 0h60v14H0z"/><path fill="#1752a4" d="M0 14h60v13H0z"/><path fill="#d52b1e" d="M0 27h60v13H0z"/>':'<path fill="#15366a" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="9" d="m0 0 60 40M60 0 0 40"/><path stroke="#c8102e" stroke-width="3" d="m0 0 60 40M60 0 0 40"/><path stroke="#fff" stroke-width="14" d="M30 0v40M0 20h60"/><path stroke="#c8102e" stroke-width="8" d="M30 0v40M0 20h60"/>'}</svg>`;
  function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2600);}

  function translate(){
    document.documentElement.lang=lang;
    document.querySelectorAll('[data-i18n]').forEach(e=>e.innerHTML=t(e.dataset.i18n));
    $('languageBtn').innerHTML=flagIcon(lang)+'<span>'+(lang==='uk'?'UA':lang.toUpperCase())+'</span>';$('racerName').placeholder=t('namePlaceholder');
    $('soundBtn').setAttribute('aria-label',save.sound?t('soundOn'):t('soundOff'));
    $('pauseBtn').setAttribute('aria-label',t('pause'));
    for(const [id,key]of [['exportProgressBtn','exportSave'],['importProgressBtn','importSave']]){$(id).setAttribute('aria-label',t(key));$(id).title=t(key);}
    $('standingsToggle').setAttribute('aria-label',t('toggleStandings'));$('liveStandings').setAttribute('aria-label',t('standings'));
    renderCards();renderPanel();updateHero();
    if(track?.tr){$('raceTrackName').textContent=named(track.tr);$('surfaceLabel').textContent=t(track.tr.surface)+' / '+t('trackGrip')+' '+Math.round(track.tr.grip*100)+'%';}
    renderStandings(true);
  }
  function renderCards(){
    $('catCards').innerHTML=CATS.map(c=>`<button class="cat-card ${save.cat===c.id?'active':''}" data-cat="${c.id}" aria-label="${esc(named(c))}" aria-pressed="${save.cat===c.id}"><img src="${photoSrc(c.id)}" alt="${esc(named(c))}"><span class="card-number">${String(c.id+1).padStart(2,'0')}</span><span class="card-text"><strong>${esc(named(c))}</strong><small>${t('class'+c.id)}</small></span></button>`).join('');
    $('trackCards').innerHTML=TRACKS.map(c=>`<button class="track-card ${save.track===c.id?'active':''}" data-track="${c.id}" aria-pressed="${save.track===c.id}" style="background:linear-gradient(125deg,${c.accent}15,#172019)"><span class="track-tag">${c.tag}</span>${trackSVG(c)}<span class="card-text"><strong>${esc(named(c))}</strong><small>${c.corners} ${t('corners').toLowerCase()} · ${Math.round(c.grip*100)}% ${t('grip').toLowerCase()}</small></span></button>`).join('');
  }
  function trackSVG(c){const xs=c.points.map(p=>p[0]),zs=c.points.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),scale=90/Math.max(maxX-minX,maxZ-minZ);const a=c.points.map(p=>[55+(p[0]-(minX+maxX)/2)*scale,55+(p[1]-(minZ+maxZ)/2)*scale]);return `<svg viewBox="0 0 110 110" aria-hidden="true"><path d="M${a.map(p=>p.join(',')).join(' L')}Z" fill="none" stroke="${c.accent}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${a[0][0]}" cy="${a[0][1]}" r="3" fill="#ff7137"/></svg>`;}
  function renderPanel(){
    const c=CATS[save.cat],p=perf(save.cat),tr=TRACKS[save.track];
    $('credits').textContent=save.credits.toLocaleString('en-US');
    $('selectedName').textContent=tab==='tracks'?named(tr):named(c);
    $('selectedDescription').textContent=tab==='tracks'?tr.tag:c.desc[lang];
    $('panelCategory').textContent=tab==='tracks'?t('trackCollection')+' / '+String(tr.id+1).padStart(2,'0'):t('class'+c.id)+' / '+String(c.id+1).padStart(2,'0');
    $('catSerial').textContent=String(c.id+1).padStart(2,'0')+' / '+CATS.length;
    $('racerName').value=save.names[c.id]||'';
    const personality=RIVAL_AI.styles[c.id];$('botStyleName').textContent=personality.title[lang];$('botStyleDescription').textContent=personality.description[lang];
    syncSensitivity();
    $('stats').innerHTML=[['speed',Math.round(p.speed*3.6)+' KM/H',p.speed/65],['acceleration',(100/(p.accel*3.6)).toFixed(1)+' S',p.accel/23],['grip',Math.round(p.grip*100)+'%',p.grip/2],['boost','×'+p.nitro.toFixed(2),p.nitro/2.1]].map(([key,val,v])=>`<div class="stat"><div class="stat-top"><span>${t(key)}</span><b>${val}</b></div><div class="stat-track"><div class="stat-fill" style="width:${clamp(v*100,5,100)}%"></div></div></div>`).join('');
    $('currentTrackLabel').textContent=named(tr)+' / '+t('laps');
    $('difficultyChoices').querySelectorAll('button').forEach(b=>{b.classList.toggle('active',Number(b.dataset.difficulty)===save.difficulty);b.setAttribute('aria-pressed',Number(b.dataset.difficulty)===save.difficulty);});
    $('trackFacts').innerHTML=[['length',((tr.length||estimateLength(tr))/1000).toFixed(2)+' KM'],['corners',tr.corners],['trackGrip',Math.round(tr.grip*100)+'%'],['surface',t(tr.surface)]].map(([k,v])=>`<div><small>${t(k)}</small><b style="${k==='surface'?'font-size:11px':''}">${v}</b></div>`).join('');
    $('trackDescription').textContent=tr.desc[lang];renderUpgrades();
    $('soundBtn').style.color=save.sound?'#ff7137':'#929b89';
  }
  function renderUpgrades(){const u=upgrades(save.cat);$('upgradeList').innerHTML=['wheelUpgrade','engineUpgrade','tailUpgrade'].map((k,i)=>{const price=350+u[i]*300;return `<div class="upgrade-row"><div class="upgrade-label">${t(k)}<span>${t('level')} ${u[i]}/5</span></div><div class="upgrade-dots">${Array.from({length:5},(_,j)=>`<i class="${j<u[i]?'on':''}"></i>`).join('')}</div><button data-upgrade="${i}" ${u[i]>=5?'disabled':''}><span>${t(u[i]>=5?'maxLevel':'upgrade')}</span><b>${u[i]>=5?'✓':price+' ◈'}</b></button></div>`;}).join('');}
  function syncSensitivity(){for(const prefix of ['','pause']){const id=prefix?'pauseSteeringSensitivity':'steeringSensitivity';$(id).value=String(save.steeringSensitivity);$(id+'Value').textContent='×'+save.steeringSensitivity.toFixed(2);}}
  function setSensitivity(value){const n=Number(value);if(!Number.isFinite(n))return;save.steeringSensitivity=Math.round(clamp(n,.5,2)*100)/100;syncSensitivity();persist();}
  function applyProgress(input){
    const loaded=PAW_SAVE.normalize(input);if(mode==='race'||mode==='paused'||mode==='result')backToGarage();
    save=loaded;lang=loaded.language||lang;save.language=lang;held={};setTab('cats');translate();selectCat(save.cat);$('languageModal').classList.add('hidden');toast(t('progressImported'));
  }
  async function exportProgress(){
    try{if(window.PawDesktop){const result=await window.PawDesktop.exportProgress(save);if(result.ok)toast(t('progressExported'));return;}
      const blob=new Blob([JSON.stringify(PAW_SAVE.envelope(save),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='paw-shift-progress.json';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast(t('progressExported'));
    }catch{toast(t('saveFailed'));}
  }
  async function importProgress(){if(window.PawDesktop){try{await window.PawDesktop.importProgress();}catch{toast(t('importFailed'));}}else $('progressFile').click();}
  $('exportProgressBtn').addEventListener('click',exportProgress);$('importProgressBtn').addEventListener('click',importProgress);
  $('progressFile').addEventListener('change',async()=>{
    const input=$('progressFile'),file=input.files?.[0];input.value='';if(!file)return;
    try{if(file.size>1024*1024)throw new Error('Too large');const data=PAW_SAVE.normalize(JSON.parse(await file.text()));if(!window.confirm(t('importConfirm')))return;try{localStorage.setItem(storeKey+'-backup',JSON.stringify(save));}catch{}applyProgress(data);}catch{toast(t('importFailed'));}
  });
  if(window.PawDesktop)window.PawDesktop.onProgressImported(data=>{try{applyProgress(data);}catch{toast(t('importFailed'));}});
  function toggleStandings(){save.standingsVisible=!save.standingsVisible;persist();renderStandings(true);}
  function renderStandings(force=false){
    $('liveStandings').classList.toggle('hidden',!save.standingsVisible);$('standingsToggle').setAttribute('aria-pressed',String(save.standingsVisible));
    if(!race||!player||!save.standingsVisible)return;
    if(!force&&race.time<race.nextStandingsAt)return;race.nextStandingsAt=race.time+.2;
    const rows=race.timing.rows([player,...race.rivals],race.time);
    $('standingsRows').innerHTML=rows.map(row=>{const r=row.racer,isPlayer=r===player,c=CATS[r.id],label=isPlayer?(save.names[r.id]||named(c)):named(c),gap=row.isLeader?t('raceLeader'):race.countdown>0||row.gap===null?'—':'+'+row.gap.toFixed(1),role=isPlayer?t('you'):RIVAL_AI.styles[r.id].title[lang];return `<div class="timing-row ${isPlayer?'is-player':''} ${row.finished?'has-finished':''}" role="row" title="${esc(role)}"><span role="cell" class="timing-position">${row.position}</span><span role="cell" class="timing-name" style="--cat-colour:#${c.color.toString(16).padStart(6,'0')}">${esc(label)}${isPlayer?'<small>'+t('you')+'</small>':''}</span><b role="cell" class="timing-gap">${gap}</b></div>`;}).join('');
  }
  function updateHero(){
    $('heroCopy').querySelector('h1').innerHTML=`<span>${t(tab==='tracks'?'trackHero1':tab==='upgrades'?'upgradeHero1':'hero1')}</span><br><span class="outline">${t(tab==='tracks'?'trackHero2':tab==='upgrades'?'upgradeHero2':'hero2')}</span>`;
    $('heroCopy').querySelector('.hero-description').innerHTML=t(tab==='tracks'?'trackCopy':tab==='upgrades'?'upgradeCopy':'description');
    $('stripTitle').textContent=t(tab==='tracks'?'chooseTrack':'chooseCat');$('selectionCount').textContent=tab==='tracks'?TRACKS.length+' / '+TRACKS.length:CATS.length+' / '+CATS.length;
  }
  function setTab(next){tab=next;document.body.dataset.tab=tab;document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));$('catSetup').classList.toggle('hidden',tab!=='cats');$('trackSetup').classList.toggle('hidden',tab!=='tracks');$('upgradeSetup').classList.toggle('hidden',tab!=='upgrades');$('catCards').classList.toggle('hidden',tab==='tracks');$('trackCards').classList.toggle('hidden',tab!=='tracks');renderPanel();updateHero();}
  function selectCat(id){save.cat=id;persist();renderCards();renderPanel();if(displayCat){garageGroup.remove(displayCat);dispose(displayCat);}displayCat=makeCat(id);displayCat.position.y=.3;garageGroup.add(displayCat);}
  function estimateLength(tr){let l=0;for(let i=0;i<tr.points.length;i++){const a=tr.points[i],b=tr.points[(i+1)%tr.points.length];l+=Math.hypot(a[0]-b[0],a[1]-b[1]);}return l;}

  // All game art below is built locally. No network requests are made at runtime.
  const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  const material=(color,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const geo={};
  function sphere(parent,mat,pos,scale){const m=new THREE.Mesh(geo.sphere||(geo.sphere=new THREE.SphereGeometry(1,32,24)),mat);m.position.set(...pos);m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function box(parent,mat,pos,scale){const m=new THREE.Mesh(geo.box||(geo.box=new THREE.BoxGeometry(1,1,1)),mat);m.position.set(...pos);m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function seeded(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
  function batchMeshes(parent,exclude=[]){
    const batches=new Map();
    for(const mesh of [...parent.children]){
      if(!mesh.isMesh||exclude.includes(mesh))continue;
      mesh.updateMatrix();const g=mesh.geometry.clone().applyMatrix4(mesh.matrix);let b=batches.get(mesh.material);if(!b){b={pos:[],normal:[],uv:[],indices:[],count:0,meshes:[]};batches.set(mesh.material,b);}
      b.pos.push(...g.attributes.position.array);b.normal.push(...g.attributes.normal.array);
      if(g.attributes.uv)b.uv.push(...g.attributes.uv.array);else for(let i=0;i<g.attributes.position.count;i++)b.uv.push(0,0);
      const index=g.index?g.index.array:Array.from({length:g.attributes.position.count},(_,i)=>i);for(const i of index)b.indices.push(i+b.count);
      b.count+=g.attributes.position.count;b.meshes.push(mesh);g.dispose();
    }
    for(const [mat,b]of batches){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.normal,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.setIndex(b.indices);const combined=new THREE.Mesh(g,mat);combined.castShadow=true;combined.receiveShadow=true;parent.add(combined);for(const mesh of b.meshes){parent.remove(mesh);if(!Object.values(geo).includes(mesh.geometry))mesh.geometry.dispose();}}
  }
  function makeCat(id){return CAT_MODELS.create(id,photoSrc(id),{box,batchMeshes,material});}
  function animateCat(cat,speed,steer,boost,dt,time,sensitivity=1){
    steer=clamp(steer,-1,1);const wheelAngle=lerp(.62,.14,clamp(Math.abs(speed)/55,0,1));
    const u=cat.userData;u.wheels.forEach(w=>{w.spin.rotation.x+=speed*dt/.46;if(w.front)w.pivot.rotation.y=steer*wheelAngle*sensitivity;});
    u.tail.rotation.z=boost?u.tail.rotation.z+dt*65:angle(u.tail.rotation.z)*Math.exp(-dt*5);u.tail.rotation.x=boost?0:Math.sin(time*2)*.025;
    u.glow.visible=boost;u.boostFX.visible=boost;u.glow.scale.setScalar(1.45+Math.sin(time*80)*.1);u.boostFX.scale.setScalar(1+Math.sin(time*47)*.07);
    u.head.rotation.z=Math.sin(time*1.6)*.008-steer*.015;
    cat.rotation.z=lerp(cat.rotation.z,-steer*Math.min(Math.abs(speed)/60,1)*.018,1-Math.exp(-dt*10));
  }
  function dispose(group){const materials=new Set(),geometries=new Set();group.traverse(o=>{if(o.geometry&&!o.geometry.userData.sharedCatResource&&!Object.values(geo).includes(o.geometry))geometries.add(o.geometry);if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));}});geometries.forEach(g=>g.dispose());materials.forEach(m=>{if(m.userData.sharedCatResource)return;for(const tx of [m.map,m.bumpMap])if(tx&&!tx.userData.sharedCatResource)tx.dispose();m.dispose();});}

  function init3D(){
    try {renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance'});}catch(e){$('fatalMessage').textContent=t('webglError');$('fatal').classList.remove('hidden');return false;}
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
    scene=new THREE.Scene();scene.background=new THREE.Color(0x171d17);scene.fog=new THREE.FogExp2(0x171d17,.032);camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.1,1800);
    const hemi=new THREE.HemisphereLight(0xd4e2da,0x515c38,2.4);hemi.name='ambient';scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xffe5bf,3.5);sun.position.set(8,14,7);sun.name='sun';sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-14;sun.shadow.camera.right=14;sun.shadow.camera.top=14;sun.shadow.camera.bottom=-14;sun.shadow.camera.far=60;sun.shadow.bias=-.0003;sun.shadow.normalBias=.025;scene.add(sun);scene.add(sun.target);
    garageGroup=new THREE.Group();scene.add(garageGroup);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),material(0x22291f,.6,.2));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;garageGroup.add(floor);
    const plinth=new THREE.Mesh(new THREE.CylinderGeometry(3.8,4, .3,100),material(0x3a4233,.5,.4));plinth.position.y=.15;plinth.receiveShadow=true;garageGroup.add(plinth);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(3.85,.016,6,128),new THREE.MeshBasicMaterial({color:0x838d6d}));ring.rotation.x=Math.PI/2;ring.position.y=.16;garageGroup.add(ring);
    const baseRing=new THREE.Mesh(new THREE.TorusGeometry(4.4,.008,4,128),new THREE.MeshBasicMaterial({color:0x59624a}));baseRing.rotation.x=Math.PI/2;baseRing.position.y=.01;garageGroup.add(baseRing);
    const grid=new THREE.GridHelper(120,60,0x3e4734,0x2b3426);grid.position.y=.005;garageGroup.add(grid);
    const spot=new THREE.SpotLight(0xffa573,80,30,.6,1);spot.position.set(-5,8,-3);garageGroup.add(spot);
    selectCat(save.cat);setGarageCamera(0);return true;
  }
  function setGarageCamera(dt){
    garageAngle+=dt*.055;const a=.7+garageAngle;
    const narrow=innerWidth<760;const dist=narrow?13.5:13.1;camera.position.set(Math.sin(a)*dist,6.1,Math.cos(a)*dist);camera.lookAt(0,1.05,0);
    // Offset the model into the space between editorial copy and the setup panel.
    camera.setViewOffset(innerWidth,innerHeight,(narrow?innerWidth*.13:innerWidth*-.035),innerHeight*(narrow?-.06:.005),innerWidth,innerHeight);camera.fov=43;camera.updateProjectionMatrix();
  }

  function buildPath(tr){
    const curve=new THREE.CatmullRomCurve3(tr.points.map(([x,z],i)=>V(x,0,z)),true,'centripetal',.15);curve.arcLengthDivisions=2400;curve.updateArcLengths();tr.length=curve.getLength();const count=1800,samples=[];
    for(let i=0;i<=count;i++){const u=i/count,p=curve.getPointAt(u%1),tan=curve.getTangentAt(u%1).normalize();p.y=heightAt(tr,u);samples.push({p,tan,right:V(tan.z,0,-tan.x),heading:Math.atan2(tan.x,tan.z)});}
    for(let i=0;i<=count;i++){const a=samples[mod(i-1,count)],b=samples[(i+1)%count];samples[i].curve=angle(b.heading-a.heading)/(tr.length/count*2);}
    return {samples,count,length:tr.length,tr};
  }
  function heightAt(tr,u){if(tr.theme==='snow')return Math.sin(u*Math.PI*4)*4+Math.sin(u*Math.PI*2)*5;if(tr.theme==='desert')return Math.sin(u*Math.PI*6)*2.7;if(tr.theme==='forest')return Math.sin(u*Math.PI*4)*1.8;return Math.sin(u*Math.PI*2)*.5;}
  function sample(s){const f=mod(s,track.length)/track.length*track.count,i=Math.floor(f),v=f-i,a=track.samples[i],b=track.samples[i+1];return {p:a.p.clone().lerp(b.p,v),right:a.right.clone().lerp(b.right,v).normalize(),heading:a.heading+angle(b.heading-a.heading)*v,curve:lerp(a.curve,b.curve,v)};}
  function roadRibbon(path,left,right,mat,y=.02){const vertices=[],uv=[],indices=[];for(let i=0;i<=path.count;i++){const s=path.samples[i];for(const offset of [left,right]){vertices.push(s.p.x+s.right.x*offset,s.p.y+y,s.p.z+s.right.z*offset);uv.push(offset===left?0:1,i/path.count*path.length/15);}
      if(i<path.count){const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.receiveShadow=true;raceGroup.add(m);return m;}
  function asphaltTexture(){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d'),r=seeded(72);ctx.fillStyle='#b3b3b3';ctx.fillRect(0,0,128,128);for(let i=0;i<7000;i++){const v=110+r()*100;ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(r()*128,r()*128,1,1);}const tx=new THREE.CanvasTexture(c);tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.repeat.set(4,1);tx.colorSpace=THREE.SRGBColorSpace;return tx;}
  function buildWorld(tr){
    if(raceGroup){scene.remove(raceGroup);dispose(raceGroup);}raceGroup=new THREE.Group();scene.add(raceGroup);track=buildPath(tr);
    scene.background=new THREE.Color(tr.sky);scene.fog=new THREE.FogExp2(tr.sky,tr.theme==='neon'?.0015:.0014);
    const sun=scene.getObjectByName('sun');sun.color.set(tr.theme==='desert'?0xffc18e:tr.theme==='neon'?0xadc1ff:0xfff2da);sun.intensity=tr.theme==='neon'?1.5:3;scene.getObjectByName('ambient').intensity=tr.theme==='neon'?1.4:2.7;
    const coastEdge=Math.max(...tr.points.map(p=>p[0]))+85;
    const terrainHeight=(x,z)=>{let dist=Infinity,nearY=0;for(let i=0;i<track.count;i+=14){const p=track.samples[i].p,d=(p.x-x)**2+(p.z-z)**2;if(d<dist){dist=d;nearY=p.y;}}const d=Math.sqrt(dist);return nearY-.8-Math.min(d*.035,7)+Math.sin(x*.015)*Math.cos(z*.012)*Math.min(d/90,1)*2;};
    const groundMat=material(tr.ground),groundGeometry=new THREE.PlaneGeometry(3600,3600,100,100),groundPosition=groundGeometry.attributes.position;
    for(let i=0;i<groundPosition.count;i++){const x=groundPosition.getX(i),z=-groundPosition.getY(i);groundPosition.setZ(i,tr.theme==='coast'&&x>coastEdge?-12:terrainHeight(x,z));}groundGeometry.computeVertexNormals();
    const ground=new THREE.Mesh(groundGeometry,groundMat);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;raceGroup.add(ground);
    roadRibbon(track,-tr.roadWidth/2-5,tr.roadWidth/2+5,material(tr.theme==='snow'?0xd7e5e6:tr.theme==='desert'?0xaa8055:tr.theme==='neon'?0x2c3447:0x688058),-.08);
    const roadMat=material(tr.road,tr.theme==='coast'?.32:.88,tr.theme==='coast'?.22:.02);roadMat.map=asphaltTexture();roadRibbon(track,-tr.roadWidth/2,tr.roadWidth/2,roadMat,.04);
    const curbCanvas=document.createElement('canvas');curbCanvas.width=16;curbCanvas.height=128;const cc=curbCanvas.getContext('2d');cc.fillStyle=tr.theme==='neon'?'#ff7341':'#db6851';cc.fillRect(0,0,16,128);cc.fillStyle='#dfdfc8';cc.fillRect(0,0,16,64);const curbTx=new THREE.CanvasTexture(curbCanvas);curbTx.wrapT=THREE.RepeatWrapping;curbTx.colorSpace=THREE.SRGBColorSpace;const curbMat=material(0xffffff);curbMat.map=curbTx;roadRibbon(track,-tr.roadWidth/2-1,-tr.roadWidth/2,curbMat,.065);roadRibbon(track,tr.roadWidth/2,tr.roadWidth/2+1,curbMat,.065);
    const white=material(tr.theme==='neon'?0x92cbcf:0xe4e5d5);roadRibbon(track,-tr.roadWidth/2+.5,-tr.roadWidth/2+.67,white,.066);roadRibbon(track,tr.roadWidth/2-.67,tr.roadWidth/2-.5,white,.066);
    const barrier=material(tr.theme==='neon'?0x536181:0x8a9690,.42,.68),posts=material(0x48554e,.7,.4);
    track.railData=TRACK_RAILS.build(track,tr);
    const r=seeded(tr.id*81+11);
    for(let side=0;side<2;side++){
      const rail=new THREE.Mesh(track.railData.geometry(side,.15,.28,.98),barrier);rail.name='guardrail-'+side;rail.receiveShadow=true;raceGroup.add(rail);
      if(tr.theme==='neon'){const light=new THREE.Mesh(track.railData.geometry(side,.035,1.015,1.075),new THREE.MeshBasicMaterial({color:side?0x68dce4:0xe07fab}));raceGroup.add(light);}
    }
    instances(new THREE.BoxGeometry(1,1,1),posts,track.railData.posts);
    // Instanced scenery keeps the five environments rich without thousands of draw calls.
    const scenery=[];for(let i=0;i<280;i++){const s=r()*track.length,q=sample(s),side=r()>.5?1:-1,off=side*(tr.roadWidth/2+20+r()*240);const x=q.p.x+q.right.x*off,z=q.p.z+q.right.z*off;
      let near=1e9;for(let j=0;j<track.count;j+=12){const p=track.samples[j].p;near=Math.min(near,(p.x-x)**2+(p.z-z)**2);}if(near<(tr.roadWidth/2+12)**2)continue;scenery.push({x,z,y:terrainHeight(x,z),scale:.65+r()*1.8,r:r()});}
    if(tr.theme==='forest'||tr.theme==='snow'){
      const trunks=[],crowns=[];scenery.forEach(p=>{const h=10*p.scale;trunks.push({pos:[p.x,p.y+h*.3,p.z],scale:[.65*p.scale,h*.65,.65*p.scale]});for(let j=0;j<3;j++)crowns.push({pos:[p.x,p.y+h*(.5+j*.22),p.z],scale:[(5-j)*p.scale,(7-j)*p.scale,(5-j)*p.scale]});});
      instances(new THREE.CylinderGeometry(1,1,1,5),material(0x75634d),trunks);instances(new THREE.ConeGeometry(1,1,7),material(tr.theme==='snow'?0xb6cdce:0x294b2f),crowns);
      if(tr.theme==='snow')makeMountains(tr,r);
    }else if(tr.theme==='desert'){
      instances(new THREE.DodecahedronGeometry(1,0),material(0x96633e),scenery.map(p=>({pos:[p.x,p.y+5*p.scale,p.z],scale:[5*p.scale,(4+p.r*12)*p.scale,5*p.scale],rot:p.r*6})));
      makeMountains(tr,r);
    }else if(tr.theme==='neon'){
      const buildings=scenery.map(p=>({pos:[p.x,p.y+15*p.scale,p.z],scale:[8*p.scale,30*p.scale,8*p.scale]}));instances(new THREE.BoxGeometry(1,1,1),material(0x29344e,.45,.25),buildings);
      const windows=[];buildings.forEach((b,i)=>{for(let j=0;j<6;j++)windows.push({pos:[b.pos[0],b.pos[1]-b.scale[1]/2+(j+.7)*b.scale[1]/6,b.pos[2]+b.scale[2]/2+.01],scale:[b.scale[0]*.7,.2, .1]});});instances(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0x7dacc3}),windows);
    }else{
      const ocean=new THREE.Mesh(new THREE.PlaneGeometry(2200,3500),material(0x438e9e,.22,.35));ocean.rotation.x=-Math.PI/2;ocean.position.set(coastEdge+1100,-3,0);raceGroup.add(ocean);
      const containers=scenery.filter(p=>p.x<coastEdge-15).map(p=>({pos:[p.x,p.y+5,p.z],scale:[12,10,22],rot:p.r*3}));instances(new THREE.BoxGeometry(1,1,1),material(0x8b6f52,.7,.2),containers);
      const tower=material(0xe0dac6);const lighthouse=new THREE.Mesh(new THREE.CylinderGeometry(4,6,38,20),tower);lighthouse.position.set(coastEdge+35,11,-240);raceGroup.add(lighthouse);const roof=new THREE.Mesh(new THREE.ConeGeometry(7,7,20),material(0xb15e48));roof.position.set(coastEdge+35,34,-240);raceGroup.add(roof);
    }
    // Start gantry, checkerboard line, and paddock.
    const start=sample(0),gantry=new THREE.Group();gantry.position.copy(start.p);gantry.rotation.y=start.heading;raceGroup.add(gantry);
    const steel=material(0x39443c,.5,.6);for(const side of [-1,1])box(gantry,steel,[side*(tr.roadWidth/2+1),4,0],[.7,8,.7]);box(gantry,material(0x1e2821),[0,7.6,0],[tr.roadWidth+3,2,.7]);
    const banner=labelTexture('PAW / SHIFT',1024,128,'#182019','#f0efe5',true);const bannerMesh=new THREE.Mesh(new THREE.PlaneGeometry(tr.roadWidth,1.7),new THREE.MeshBasicMaterial({map:banner,side:THREE.DoubleSide}));bannerMesh.position.set(0,7.6,.38);gantry.add(bannerMesh);
    for(let i=0;i<Math.floor(tr.roadWidth);i++)for(let j=0;j<3;j++)box(gantry,material((i+j)%2?0x222c25:0xe8e8d4),[-tr.roadWidth/2+i+.5,.09,j*.8-1.2],[1,.015,.8]);
    for(let i=0;i<4;i++){const q=sample(40+i*25);const building=box(raceGroup,material(i%2?0x9eac9b:0xd8d8bf),[q.p.x+q.right.x*(tr.roadWidth/2+13),q.p.y+3,q.p.z+q.right.z*(tr.roadWidth/2+13)],[14,6,18]);building.rotation.y=q.heading;}
    for(let i=1;i<=tr.corners;i++){const q=sample(track.length*i/tr.corners);const board=new THREE.Group();board.position.copy(q.p).addScaledVector(q.right,tr.roadWidth/2+5);board.position.y+=2.8;board.rotation.y=q.heading+Math.PI;raceGroup.add(board);box(board,steel,[0,-1.2,0],[.18,3.5,.18]);const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.8,1.6),new THREE.MeshBasicMaterial({map:labelTexture(String(i).padStart(2,'0'),128,80,'#e9e9d4','#283021'),side:THREE.DoubleSide}));board.add(sign);}
  }
  function instances(geometry,mat,items){const mesh=new THREE.InstancedMesh(geometry,mat,items.length);const dummy=new THREE.Object3D();items.forEach((p,i)=>{dummy.position.set(...p.pos);dummy.scale.set(...p.scale);dummy.rotation.set(0,p.rot||0,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.receiveShadow=true;mesh.castShadow=false;raceGroup.add(mesh);}
  function makeMountains(tr,r){const items=[];for(let i=0;i<32;i++){const a=i/32*Math.PI*2;items.push({pos:[Math.sin(a)*1100,-20,Math.cos(a)*1100],scale:[180+r()*150,180+r()*220,180+r()*150],rot:r()*6});}instances(new THREE.ConeGeometry(1,1,6),material(tr.theme==='snow'?0xe2e9df:0xab7650),items);}
  function labelTexture(text,w,h,bg,fg,bold=false){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=fg;x.font=`${bold?900:700} ${h*.63}px Arial`;x.textAlign='center';x.textBaseline='middle';x.fillText(text,w/2,h*.52);const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;return tx;}

  function initSound(){if(sound)return;try{const ctx=new (window.AudioContext||window.webkitAudioContext)(),master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter();osc.type='sawtooth';filter.type='lowpass';filter.frequency.value=300;osc.connect(filter);filter.connect(master);osc.start();const turbo=ctx.createOscillator(),tg=ctx.createGain();turbo.type='sine';turbo.frequency.value=180;tg.gain.value=0;turbo.connect(tg);tg.connect(ctx.destination);turbo.start();sound={ctx,master,osc,filter,turbo,tg};}catch(e){}}
  function audioUpdate(){if(!sound)return;const active=save.sound&&mode==='race'&&race&&race.countdown<=0;const v=player?Math.abs(player.speed):0;const tm=sound.ctx.currentTime;sound.master.gain.setTargetAtTime(active?.018:0,tm,.1);sound.osc.frequency.setTargetAtTime(35+v*2.3,tm,.1);sound.filter.frequency.setTargetAtTime(160+v*13,tm,.1);sound.tg.gain.setTargetAtTime(active&&player.boost?.018:0,tm,.05);sound.turbo.frequency.setTargetAtTime(180+v*10,tm,.1);}

  function startRace(){
    if(!renderer)return;initSound();if(sound)sound.ctx.resume();held={};$('languageModal').classList.add('hidden');$('pauseModal').classList.add('hidden');$('resultModal').classList.add('hidden');$('garage').classList.add('hidden');$('hud').classList.remove('hidden');document.body.classList.add('racing');garageGroup.visible=false;camera.clearViewOffset();camera.fov=62;camera.updateProjectionMatrix();
    buildWorld(TRACKS[save.track]);
    const p=perf(save.cat),startS=0;
    const totalRacers=CATS.length,playerSlot=totalRacers-1;
    player={id:save.cat,uid:'player',copy:1,model:makeCat(save.cat),s:-6-Math.floor(playerSlot/2)*7-(playerSlot%2)*.8,offset:playerSlot%2?3.2:-3.2,speed:0,yaw:0,steer:0,nitro:p.capacity,nitroLocked:false,boost:false,perf:p,lap:0,lapStarted:0,bestLap:Infinity,finishTime:null};raceGroup.add(player.model);
    const ids=CATS.filter(c=>c.id!==save.cat).map(c=>c.id);
    race={time:0,countdown:3.7,rivals:[],totalRacers,startS,total:track.length*2,results:[],messageUntil:0,paid:false,nextStandingsAt:0};
    ids.forEach((id,i)=>{const model=makeCat(id),performance=perf(id);const bot={id,uid:'bot-'+i,copy:1,model,s:-6-Math.floor(i/2)*7-(i%2)*.8,offset:i%2?3.2:-3.2,lane:i%2?1:-1,speed:0,perf:performance,nitro:performance.capacity,nitroLocked:false,boost:false,phase:id*1.6,finishTime:null};race.rivals.push(bot);raceGroup.add(model);});
    race.timing=RACE_TIMING.create([player,...race.rivals],race.total);
    mode='race';messageTimer=4.7;$('raceMessage').textContent=t('raceHint');$('raceTrackName').textContent=named(track.tr);$('surfaceLabel').textContent=t(track.tr.surface)+' / '+t('trackGrip')+' '+Math.round(track.tr.grip*100)+'%';$('countdown').textContent='3';
    placeRacer(player);race.rivals.forEach(placeRacer);updateRaceCamera(.016,true);updateHUD();renderStandings(true);
  }
  function placeRacer(r){const q=sample(r.s);r.model.position.copy(q.p).addScaledVector(q.right,r.offset);r.model.position.y+=.12;r.model.rotation.y=q.heading+(r.yaw||0);}
  function stepPlayer(dt){
    const p=player,tr=track.tr,perf=p.perf,q=sample(p.s),diff=save.difficulty;
    // With the cat facing +Z, camera-right is local -X. Keep physical keys screen-correct.
    const brake=!!held.KeyS||!!held.ArrowDown,accel=!brake&&(!!held.KeyW||!!held.ArrowUp);const steer=(held.KeyA||held.ArrowLeft?1:0)-(held.KeyD||held.ArrowRight?1:0);
    p.steer=lerp(p.steer,steer,1-Math.exp(-dt*8/Math.sqrt(perf.mass)));const offroad=Math.abs(p.offset)>tr.roadWidth/2;
    const shift=!!(held.ShiftLeft||held.ShiftRight);if(p.nitro<=1)p.nitroLocked=true;if(!shift||p.nitro>p.perf.capacity*.25)p.nitroLocked=false;
    p.boost=shift&&!p.nitroLocked&&p.nitro>1&&p.speed>4&&accel&&!offroad;
    if(p.boost)p.nitro=Math.max(0,p.nitro-dt*23);else p.nitro=Math.min(perf.capacity,p.nitro+dt*(5.5+upgrades(p.id)[2]*.4));
    const grip=perf.grip*tr.grip*(offroad?.48:1);
    p.speed=VEHICLE_PHYSICS.stepSpeed(p.speed,{throttle:accel,brake,boost:p.boost,performance:perf,offroad},dt);
    const steeringAngle=lerp(.62,.14,clamp(Math.abs(p.speed)/55,0,1))*save.steeringSensitivity;
    const idealYawRate=p.steer*steeringAngle*p.speed/(3.6*(1+p.speed*p.speed/(1900*grip)));
    const ds=p.speed*Math.cos(p.yaw)*dt/Math.max(.6,1-q.curve*p.offset);
    p.yaw=angle(p.yaw+idealYawRate*dt-q.curve*ds);
    // Beginner assistance gently damps small slides, while steering remains in the player's hands.
    if(diff===0&&Math.abs(p.yaw)<.45&&!steer)p.yaw*=Math.exp(-dt*.4);
    const lateral=p.speed*Math.sin(p.yaw);
    const slide=Math.abs(p.speed)>20?(p.speed*p.speed*q.curve*.0032/(grip*Math.sqrt(perf.mass))):0;
    p.offset+=(lateral-slide)*dt;p.s+=ds;
    const railIndex=Math.floor(mod(p.s,track.length)/track.length*track.count),railMask=track.railData.masks[p.offset>=0?1:0],railPresent=railMask[railIndex]&&railMask[railIndex+1];
    const halfBody=Math.max(.7,CAT_MODELS.profiles[p.id].body[0]);
    const limit=tr.roadWidth/2+(railPresent?3:5)-halfBody-.2;
    if(Math.abs(p.offset)>limit){p.offset=Math.sign(p.offset)*limit;p.speed*=Math.exp(-dt*3);p.yaw=lerp(p.yaw,0,1-Math.exp(-dt*2.8));if(Math.abs(p.steer)>.1)p.model.userData.roll+=dt;}
    for(const bot of race.rivals){if(bot.finishTime!==null)continue;let gap=mod(bot.s-p.s+track.length/2,track.length)-track.length/2;if(Math.abs(gap)<3.8&&Math.abs(p.offset-bot.offset)<1.8){const side=Math.sign(p.offset-bot.offset)||1;p.offset+=side*dt*4;if(gap>0&&p.speed>bot.speed)p.speed=lerp(p.speed,bot.speed*.85,dt*7);bot.offset-=side*dt;}}
    p.offset=clamp(p.offset,-limit,limit);
    if(p.s>=race.startS+race.total&&!p.finishTime){p.finishTime=race.time;race.timing.record(p,race.time);const finalLap=race.time-p.lapStarted;p.bestLap=Math.min(p.bestLap,finalLap);finishRace();return;}
    const completed=Math.max(0,Math.floor((p.s-race.startS)/track.length));if(completed>p.lap){const lapTime=race.time-p.lapStarted;p.bestLap=Math.min(p.bestLap,lapTime);p.lap=completed;p.lapStarted=race.time;showRaceMessage(t('finalLap'),2.5);}
    race.timing.record(p,race.time);placeRacer(p);animateCat(p.model,p.speed,p.steer,p.boost,dt,elapsed,save.steeringSensitivity);
    if(messageTimer<=0){$('raceMessage').textContent=Math.cos(p.yaw)<-.2?t('wrongWay'):offroad?t('offroad'):'';}
  }
  function stepRivals(dt){
    const context={difficulty:save.difficulty,time:race.time,length:track.length,grip:track.tr.grip,roadWidth:track.tr.roadWidth,sample,racers:[...race.rivals,player],halfWidth:id=>Math.max(.68,CAT_MODELS.profiles[id].body[0]*.93)+.22};
    for(const bot of race.rivals){if(bot.finishTime!==null)continue;
      RIVAL_AI.step(bot,context,dt);
      if(bot.s>=race.startS+race.total)bot.finishTime=race.time;
      race.timing.record(bot,race.time);placeRacer(bot);animateCat(bot.model,bot.speed,sample(bot.s).curve*20,bot.boost,dt,elapsed);
    }
  }
  function updateRaceCamera(dt,instant=false){
    const q=sample(player.s),ahead=sample(player.s+16);const forward=V(Math.sin(q.heading+player.yaw*.45),0,Math.cos(q.heading+player.yaw*.45));const target=player.model.position.clone().addScaledVector(forward,-(12+Math.abs(player.speed)*.035));target.y+=6.3;
    camera.position.lerp(target,instant?1:1-Math.exp(-dt*6));const look=player.model.position.clone().lerp(ahead.p,.55);look.y=player.model.position.y+1.8;camera.lookAt(look);const fov=player.boost?72:62;camera.fov=lerp(camera.fov,fov,1-Math.exp(-dt*4));camera.updateProjectionMatrix();
    const sun=scene.getObjectByName('sun');sun.position.copy(player.model.position).add(V(35,65,30));sun.target.position.copy(player.model.position);sun.shadow.camera.left=-55;sun.shadow.camera.right=55;sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;sun.shadow.camera.far=160;sun.shadow.camera.updateProjectionMatrix();
  }
  function resetPlayer(){if(!player||!race||mode!=='race')return;player.offset=0;player.yaw=0;player.speed=0;player.steer=0;placeRacer(player);updateRaceCamera(.016,true);showRaceMessage(t('resetNotice'),1.6);}
  function showRaceMessage(msg,seconds){messageTimer=seconds;$('raceMessage').textContent=msg;}
  function updateHUD(){if(!race)return;const p=player;const position=[p,...race.rivals].sort(RACE_TIMING.compare).indexOf(p)+1;renderStandings();
    $('position').innerHTML=position+'<span>/ '+race.totalRacers+'</span>';$('lap').textContent=Math.min(p.lap+1,2)+' / 2';$('time').textContent=fmt(race.time);$('speed').textContent=String(Math.round(Math.abs(p.speed)*3.6)).padStart(3,'0');const n=p.nitro/p.perf.capacity*100;$('nitroPercent').textContent=Math.round(n)+'%';$('nitroFill').style.width=n+'%';$('hud').classList.toggle('boosting',p.boost);$('driftLabel').textContent=p.boost?t('boosting'):Math.abs(p.yaw)>.18&&p.speed>20?t('drift'):'';drawMinimap();}
  function drawMinimap(){const c=$('minimap'),ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);const pts=track.tr.points,minX=Math.min(...pts.map(p=>p[0]))-30,maxX=Math.max(...pts.map(p=>p[0]))+30,minZ=Math.min(...pts.map(p=>p[1]))-30,maxZ=Math.max(...pts.map(p=>p[1]))+30;const scale=Math.min((w-25)/(maxX-minX),(h-25)/(maxZ-minZ));const project=p=>[w/2+(p.x-(minX+maxX)/2)*scale,h/2+(p.z-(minZ+maxZ)/2)*scale];ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();track.samples.forEach((s,i)=>{if(i%10)return;const [x,y]=project(s.p);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.strokeStyle='#0c1b15b0';ctx.lineWidth=9;ctx.stroke();ctx.strokeStyle='#d2dec19a';ctx.lineWidth=3;ctx.stroke();for(const b of [...race.rivals,player]){const [x,y]=project(b.model.position);ctx.beginPath();ctx.arc(x,y,b===player?5:3.1,0,7);ctx.fillStyle=b===player?'#ff853e':'#e2e9db';ctx.fill();if(b===player){ctx.strokeStyle='#1c2921';ctx.lineWidth=2;ctx.stroke();}}}
  function finishRace(){
    mode='result';held={};player.boost=false;const rows=[...race.rivals.map(b=>({...b,player:false})),{...player,player:true}];rows.sort((a,b)=>{if(a.finishTime&&b.finishTime)return a.finishTime-b.finishTime;if(a.finishTime)return -1;if(b.finishTime)return 1;return b.s-a.s;});const place=rows.findIndex(r=>r.player)+1;const reward=(race.totalRacers+1-place)*70+(save.difficulty+1)*120;
    if(!race.paid){save.credits+=reward;race.paid=true;const key=save.track+'-'+save.difficulty;const best=save.records[key];if(!best||race.time<best)save.records[key]=race.time;persist();}
    $('resultTitle').textContent=place===1?t('first'):t('finish');$('resultSubtitle').textContent=(save.names[save.cat]||named(CATS[save.cat]))+' · '+place+' / '+race.totalRacers+' · '+named(track.tr);
    $('resultStats').innerHTML=`<div><small>${t('yourTime')}</small>${fmt(race.time)}</div><div><small>${t('bestLap')}</small>${fmt(player.bestLap)}</div><div><small>${t('reward')}</small><span class="orange">+${reward} ◈</span></div>`;
    $('leaderboard').innerHTML=rows.map((r,i)=>`<div class="leader-row ${r.player?'player':''}"><span>${i+1}</span><span>${esc(r.player?(save.names[r.id]||named(CATS[r.id])):named(CATS[r.id]))}${r.player?' / '+t('you'):''}</span><span>${r.finishTime?fmt(r.finishTime):'+'+Math.max(1,Math.round((race.startS+race.total-r.s)/Math.max(r.speed,15)))+' s'}</span></div>`).join('');
    $('resultModal').classList.remove('hidden');audioUpdate();
  }
  function pauseGame(){if(mode!=='race')return;mode='paused';held={};syncSensitivity();$('pauseModal').classList.remove('hidden');audioUpdate();}
  function resumeGame(){if(mode!=='paused')return;mode='race';held={};if(document.activeElement?.type==='range')document.activeElement.blur();$('pauseModal').classList.add('hidden');if(sound)sound.ctx.resume();}
  function backToGarage(){mode='garage';held={};$('pauseModal').classList.add('hidden');$('resultModal').classList.add('hidden');$('hud').classList.add('hidden');$('garage').classList.remove('hidden');document.body.classList.remove('racing');if(raceGroup){scene.remove(raceGroup);dispose(raceGroup);raceGroup=null;}race=null;player=null;garageGroup.visible=true;scene.background.set(0x171d17);scene.fog=new THREE.FogExp2(0x171d17,.032);const sun=scene.getObjectByName('sun');sun.position.set(8,14,7);sun.target.position.set(0,0,0);sun.intensity=3.5;sun.color.set(0xffe5bf);sun.shadow.camera.left=-14;sun.shadow.camera.right=14;sun.shadow.camera.top=14;sun.shadow.camera.bottom=-14;sun.shadow.camera.far=60;sun.shadow.camera.updateProjectionMatrix();scene.getObjectByName('ambient').intensity=2.4;renderPanel();setGarageCamera(0);audioUpdate();}

  // DOM events use physical key codes: WASD works with EN, UK and RU layouts.
  document.querySelectorAll('[data-language]').forEach(b=>{b.querySelector('.language-symbol').innerHTML=flagIcon(b.dataset.language);b.addEventListener('click',()=>{lang=b.dataset.language;save.language=lang;persist();translate();$('languageModal').classList.add('hidden');});});
  $('languageBtn').addEventListener('click',()=>$('languageModal').classList.remove('hidden'));
  document.querySelectorAll('#mainNav [data-tab]').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
  $('catCards').addEventListener('click',e=>{const b=e.target.closest('[data-cat]');if(b)selectCat(Number(b.dataset.cat));});
  $('trackCards').addEventListener('click',e=>{const b=e.target.closest('[data-track]');if(b){save.track=Number(b.dataset.track);persist();renderCards();renderPanel();}});
  $('trackShortcut').addEventListener('click',()=>setTab('tracks'));
  $('difficultyChoices').addEventListener('click',e=>{const b=e.target.closest('[data-difficulty]');if(b){save.difficulty=Number(b.dataset.difficulty);persist();renderPanel();}});
  $('racerName').addEventListener('input',()=>{save.names[save.cat]=$('racerName').value.trim();persist();});
  for(const id of ['steeringSensitivity','pauseSteeringSensitivity'])$(id).addEventListener('input',()=>setSensitivity($(id).value));
  $('standingsToggle').addEventListener('click',toggleStandings);
  $('upgradeList').addEventListener('click',e=>{const b=e.target.closest('[data-upgrade]');if(!b)return;const i=Number(b.dataset.upgrade),u=[...upgrades(save.cat)],price=350+u[i]*300;if(u[i]>=5)return;if(save.credits<price){toast(t('noCredits'));return;}save.credits-=price;u[i]++;save.upgrades[save.cat]=u;persist();renderPanel();toast(t('upgraded'));});
  $('raceBtn').addEventListener('click',startRace);$('pauseBtn').addEventListener('click',pauseGame);$('resumeBtn').addEventListener('click',resumeGame);$('restartBtn').addEventListener('click',startRace);$('againBtn').addEventListener('click',startRace);$('exitBtn').addEventListener('click',backToGarage);$('garageBtn').addEventListener('click',backToGarage);
  $('soundBtn').addEventListener('click',()=>{initSound();save.sound=!save.sound;if(sound)sound.ctx.resume();persist();renderPanel();toast(t(save.sound?'soundOn':'soundOff'));audioUpdate();});
  document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();setTab('cats');});
  addEventListener('keydown',e=>{
    if(e.code==='Escape'){e.preventDefault();if(e.repeat)return;if(mode==='race')pauseGame();else if(mode==='paused')resumeGame();else if(save.language)$('languageModal').classList.add('hidden');return;}
    if(e.target instanceof HTMLInputElement)return;
    if(e.code==='Tab'&&(mode==='race'||mode==='paused')){e.preventDefault();if(!e.repeat)toggleStandings();return;}
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)||(e.code==='Space'&&!['BUTTON','SUMMARY'].includes(e.target?.tagName)))e.preventDefault();
    held[e.code]=true;if(e.repeat)return;if(e.code==='KeyR')resetPlayer();
  });
  addEventListener('keyup',e=>{delete held[e.code];});addEventListener('blur',()=>{held={};if(mode==='race')pauseGame();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='race')pauseGame();});
  addEventListener('resize',()=>{if(!renderer)return;renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;if(mode==='garage')setGarageCamera(0);camera.updateProjectionMatrix();});
  function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-lastTime)/1000,.05);lastTime=now;elapsed+=dt;if(!renderer)return;
    if(mode==='garage'){setGarageCamera(dt);displayCat.rotation.y=Math.sin(elapsed*.21)*.13;animateCat(displayCat,0,Math.sin(elapsed*.7)*.4,false,dt,elapsed);if(held.KeyA)garageAngle-=dt*1.6;if(held.KeyD)garageAngle+=dt*1.6;}
    if(mode==='race'){
      if(race.countdown>0){race.countdown-=dt;$('countdown').textContent=race.countdown>.7?Math.ceil(race.countdown-.7):race.countdown>0?t('go'):'';updateRaceCamera(dt);}
      else{$('countdown').textContent='';race.time+=dt;stepRivals(dt);stepPlayer(dt);if(mode==='race')updateRaceCamera(dt);}
      messageTimer=Math.max(0,messageTimer-dt);updateHUD();audioUpdate();
    }
    renderer.render(scene,camera);
  }
  translate();if(save.language)$('languageModal').classList.add('hidden');if(init3D())requestAnimationFrame(frame);
  // Read-only diagnostics for local verification and future desktop packaging.
  window.PawShift={get state(){return {mode,language:lang,cat:save.cat,track:save.track,difficulty:save.difficulty,credits:save.credits,steeringSensitivity:save.steeringSensitivity,standingsVisible:save.standingsVisible,player:player?{s:player.s,speed:player.speed,offset:player.offset,nitro:player.nitro,lap:player.lap,boost:player.boost}:null,race:race?{time:race.time,countdown:race.countdown,length:track.length,totalRacers:race.totalRacers,rivals:race.rivals.map(b=>({id:b.id,uid:b.uid,copy:b.copy,s:b.s,speed:b.speed,boost:b.boost,style:RIVAL_AI.styles[b.id].title[lang]}))}:null,drawCalls:renderer?.info.render.calls};}};
})();
