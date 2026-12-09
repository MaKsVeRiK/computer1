/* Deterministic, offline checks. This is a Node simulation, not a browser or a WebGL visual test. */
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const THREE=require('./vendor/three.min.js');
let frameCallback;
class ClassList{constructor(){this.items=new Set();}add(...xs){xs.forEach(x=>this.items.add(x));}remove(...xs){xs.forEach(x=>this.items.delete(x));}toggle(x,force){const on=force??!this.items.has(x);on?this.items.add(x):this.items.delete(x);return on;}contains(x){return this.items.has(x);}}
const noop=()=>{};
const canvasContext=new Proxy({measureText:()=>({width:30})},{get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>(o[k]=v,true)});
class Element{constructor(id){this.id=id;this.classList=new ClassList();this.style={};this.dataset={};this.listeners={};this.children={};this.attributes={};this.value='';this.innerHTML='';this.textContent='';this.width=240;this.height=190;}addEventListener(k,fn){this.listeners[k]=fn;}setAttribute(k,v){this.attributes[k]=String(v);}querySelector(sel){return this.children[sel]??=(new Element(sel));}querySelectorAll(){return [];}getContext(){return canvasContext;}}
const elements=new Map();const $=id=>{if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);};
const events={};
let persistedSave=null;
class TestImage{set src(v){this._src=v;this.width=this.naturalWidth=1024;this.height=this.naturalHeight=1024;this.onload?.();}get src(){return this._src;}}
const realRenderer=THREE.WebGLRenderer;
THREE.WebGLRenderer=class{constructor(){this.shadowMap={};this.info={render:{calls:0}};}setPixelRatio(){}setSize(){}render(){}};
const ctx=vm.createContext({THREE,console,Math,JSON,Set,Map,Number,String,Array,Object,Infinity,Image:TestImage,HTMLInputElement:class{},innerWidth:1440,innerHeight:900,devicePixelRatio:1,performance:{now:()=>0},requestAnimationFrame:cb=>{frameCallback=cb;},setTimeout:()=>1,clearTimeout:noop,localStorage:{getItem:()=>persistedSave,setItem:(key,value)=>persistedSave=value},document:{getElementById:$,querySelectorAll:()=>[],querySelector:sel=>$(sel),createElement:tag=>new Element(tag),documentElement:{},body:{classList:new ClassList(),dataset:{}},addEventListener:(k,f)=>events['document:'+k]=f},addEventListener:(k,f)=>events[k]=f});ctx.window=ctx;
vm.runInContext(fs.readFileSync('circuit-data.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('photo-data.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('data.js','utf8'),ctx);
for(const file of ['save-data.js','cat-models.js','vehicle-physics.js','rival-ai.js','race-timing.js','track-rails.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
let source=fs.readFileSync('game.js','utf8');
source=source.replace('  // Read-only diagnostics','  window.__check={startRace,backToGarage,setTab,selectCat,stepPlayer,stepRivals,perf,sample,resetPlayer,pauseGame,resumeGame,translate,placeRacer,updateRaceCamera,flagIcon,setSensitivity,renderStandings,updateHUD,get camera(){return camera;},get save(){return save;},get player(){return player;},get race(){return race;},get track(){return track;},get scene(){return scene;},setLanguage(v){lang=v;translate();},setHeld(v){held=v;},setMode(v){mode=v;}};\n  // Read-only diagnostics');
vm.runInContext(source,ctx);
const api=ctx.__check;
assert.equal(ctx.PawShift.state.mode,'garage');
for(const lang of ['ru','uk','en']){api.setLanguage(lang);assert.equal(ctx.document.documentElement.lang,lang);assert.ok($('languageBtn').innerHTML.includes('data-flag="'+lang+'"'));}
assert.ok(api.flagIcon('uk').includes('#0057b7')&&api.flagIcon('uk').includes('#ffd700'));
assert.ok(!api.flagIcon('uk').includes('#d52b1e'));
assert.ok(api.flagIcon('ru').includes('#1752a4')&&api.flagIcon('ru').includes('#d52b1e'));
for(let i=0;i<11;i++){api.selectCat(i);assert.equal(ctx.PawShift.state.cat,i);assert.ok(api.scene.children.length>0);}
api.setTab('tracks');assert.ok(!$('trackSetup').classList.contains('hidden'));
api.setTab('upgrades');const before=api.save.credits;$('upgradeList').listeners.click({target:{closest:()=>({dataset:{upgrade:'0'}})}});assert.equal(api.save.credits,before-350);assert.equal(api.save.upgrades[10][0],1);
api.selectCat(0);api.setTab('cats');
// Recorded timing must survive braking, stops, backward driving, lap boundaries and finishes.
const timing=vm.runInContext('RACE_TIMING',ctx),ai=vm.runInContext('RIVAL_AI',ctx);
const a={uid:'a',s:0,finishTime:null},b={uid:'b',s:-10,finishTime:null},clock=timing.create([a,b],2000);
for(const [s,t]of [[10,1],[30,2],[60,3],[60,4],[50,5],[65,6]]){a.s=s;clock.record(a,t);}
assert.equal(clock.timeAt('a',30),2);assert.equal(clock.timeAt('a',60),3);assert.ok(Math.abs(clock.timeAt('a',62.5)-(5+12.5/15))<.00001,'Resume timing must account for a stopped or reversing leader');
b.s=30;clock.record(b,7);assert.equal(clock.rows([b,a],7)[1].gap,5);assert.equal(clock.rows([a,b],9)[1].gap,7);
assert.equal(clock.timeAt('a',-1),null);
const c={uid:'c',s:0,finishTime:null},d={uid:'d',s:-1,finishTime:null},laps=timing.create([c,d],2000);
c.s=1200;laps.record(c,60);d.s=200;laps.record(d,60);assert.equal(laps.rows([d,c],60)[1].gap,50,'Lapped cats must use absolute distance');
c.s=2000;c.finishTime=100;laps.record(c,100);d.s=2000;d.finishTime=110;laps.record(d,110);assert.equal(laps.rows([d,c],1000)[1].gap,10,'Finish gaps must freeze');
assert.equal(new Set(ai.styles.map(s=>s.title.en)).size,11);
for(const style of ai.styles)for(const lang of ['ru','uk','en'])assert.ok(style.title[lang]&&style.description[lang]);
// Isolate personality with identical hardware: observe driving, not the profile constants.
const identicalPerf={speed:50,accel:15,grip:1,mass:1,nitro:1.5,capacity:100};
const testBot=(id,extra={})=>({id,uid:'personality-'+id,s:100,offset:3.2,lane:1,speed:20,nitro:30,boost:false,nitroLocked:false,finishTime:null,phase:0,perf:identicalPerf,...extra});
const testContext=(racers,curve=0)=>({difficulty:1,time:10,length:1000,grip:1,roadWidth:18,sample:()=>({curve}),halfWidth:()=>1,racers});
const nine=testBot(6),mei=testBot(10);ai.step(nine,testContext([nine]),.05);ai.step(mei,testContext([mei]),.05);assert.ok(nine.boost&&nine.nitro<30);assert.ok(!mei.boost&&mei.nitro>30,'Mei must save nitro for a prepared attack');
const cucumber=testBot(2,{speed:0}),sprinter=testBot(0,{speed:0});
let cucumberAverage=0,sprinterAverage=0;for(let i=0;i<100;i++){ai.step(cucumber,testContext([cucumber],.06),.05);ai.step(sprinter,testContext([sprinter],.06),.05);if(i>=50){cucumberAverage+=cucumber.speed/50;sprinterAverage+=sprinter.speed/50;}}assert.ok(cucumberAverage>sprinterAverage+1,'Cucumber must carry more corner speed on identical hardware');
function laneAttack(id){const bot=testBot(id),leader=testBot(1,{uid:'slow',s:118,speed:6});const context=testContext([bot,leader]);for(let i=0;i<20;i++){context.time+=.05;leader.s=bot.s+18;ai.step(bot,context,.05);}return bot.offset;}
assert.ok(laneAttack(10)<laneAttack(7)-1,'Tiny Mei must change lanes more decisively than round Kira');
const defender=testBot(5),runner=testBot(0),challenger=testBot(10,{uid:'challenger',s:85,offset:-3.2,speed:25});ai.step(defender,testContext([defender,challenger]),.5);ai.step(runner,testContext([runner,challenger]),.5);assert.ok(defender.offset<runner.offset-.5,'Brick should cover an approaching challenger');
const stopped=testBot(7,{uid:'stopped',s:105,speed:0}),approaching=testBot(6,{speed:40});ai.step(approaching,testContext([approaching,stopped]),.05);assert.ok(approaching.s<=100&&approaching.speed===0,'Bots must not drive through a stopped cat');
// Range controls stay in sync in garage and pause, and update saved settings.
assert.equal(api.save.steeringSensitivity,1);
$('steeringSensitivity').value='.5';$('steeringSensitivity').listeners.input();assert.equal(api.save.steeringSensitivity,.5);assert.equal($('pauseSteeringSensitivity').value,'0.5');assert.equal(JSON.parse(persistedSave).steeringSensitivity,.5);
$('pauseSteeringSensitivity').value='2';$('pauseSteeringSensitivity').listeners.input();assert.equal(api.save.steeringSensitivity,2);assert.equal($('steeringSensitivityValue').textContent,'×2.00');
api.setSensitivity(99);assert.equal(api.save.steeringSensitivity,2);api.setSensitivity(-1);assert.equal(api.save.steeringSensitivity,.5);api.setSensitivity(1);
api.save.track=3;api.startRace();api.race.countdown=0;
let prevented=false;events.keydown({code:'Tab',repeat:false,target:{},preventDefault(){prevented=true;}});assert.ok(prevented);assert.ok($('liveStandings').classList.contains('hidden'));assert.equal(JSON.parse(persistedSave).standingsVisible,false);
events.keydown({code:'Tab',repeat:true,target:{},preventDefault:noop});assert.equal(api.save.standingsVisible,false);
events.keydown({code:'Tab',repeat:false,target:new ctx.HTMLInputElement(),preventDefault:noop});assert.equal(api.save.standingsVisible,false);
$('standingsToggle').listeners.click();assert.equal(api.save.standingsVisible,true);assert.equal($('standingsToggle').attributes['aria-pressed'],'true');assert.equal(($('standingsRows').innerHTML.match(/role="row"/g)||[]).length,11);
api.pauseGame();let rangeBlurred=false;ctx.document.activeElement={type:'range',blur(){rangeBlurred=true;}};events.keydown({code:'Escape',repeat:false,target:new ctx.HTMLInputElement(),preventDefault:noop});assert.equal(ctx.PawShift.state.mode,'race');assert.ok(rangeBlurred);ctx.document.activeElement=null;
api.save.names[0]='<img src=x onerror=alert(1)>';api.renderStandings(true);assert.ok(!$('standingsRows').innerHTML.includes('<img'));delete api.save.names[0];
// 0.5x and 2x scale the actual yaw response, including the visible front wheel angles.
const steeringResponses=[];
for(const sensitivity of [.5,1,2]){
  api.setSensitivity(sensitivity);Object.assign(api.player,{s:50,offset:0,yaw:0,steer:0,speed:15});api.setHeld({KeyW:true,KeyD:true});api.race.time+=1/60;
  const q=api.sample(50);api.stepPlayer(1/60);const ds=api.player.s-50;steeringResponses.push({yaw:api.player.yaw+q.curve*ds,wheel:api.player.model.userData.wheels[2].pivot.rotation.y});
}
for(const key of ['yaw','wheel']){assert.ok(Math.abs(steeringResponses[0][key]/steeringResponses[1][key]-.5)<.00001);assert.ok(Math.abs(steeringResponses[2][key]/steeringResponses[1][key]-2)<.00001);}
api.setSensitivity(1);api.backToGarage();
let mapReports=[];
for(let map=0;map<5;map++){
  api.save.track=map;api.startRace();assert.equal(ctx.PawShift.state.mode,'race');const path=api.track;
  assert.equal(api.race.rivals.length,10);assert.equal(api.race.totalRacers,11);assert.ok(path.length>1500&&path.length<4000);assert.ok(path.samples.every(s=>Number.isFinite(s.p.x)&&Number.isFinite(s.curve)));
  assert.ok(path.samples[0].p.distanceTo(path.samples[path.count].p)<.01);
  // Continuous rail sections share their vertices; folded offsets never put steel on the road.
  for(let side=0;side<2;side++){
    const rails=path.railData,mask=rails.masks[side],g=rails.geometry(side,.16,.33,1.02),pos=g.attributes.position;
    assert.equal(mask[0],mask[path.count]);assert.ok(g.index.count>0);
    assert.ok(Array.from(pos.array).every(Number.isFinite));assert.ok(Array.from(g.attributes.normal.array).every(Number.isFinite));
    for(let k=0;k<4;k++)assert.ok(new THREE.Vector3().fromBufferAttribute(pos,k).distanceTo(new THREE.Vector3().fromBufferAttribute(pos,path.count*4+k))<.001,'Open guardrail seam');
    for(let i=0;i<path.count;i+=7)if(mask[i]&&mask[i+1]){
      assert.ok(Math.hypot(rails.centres[side][i].x-rails.centres[side][i+1].x,rails.centres[side][i].z-rails.centres[side][i+1].z)<8,'Long guardrail connector');
      const c=rails.centres[side][i];let closest=Infinity;for(let j=0;j<path.count;j++)closest=Math.min(closest,Math.hypot(c.x-path.samples[j].p.x,c.z-path.samples[j].p.z));
      assert.ok(closest>=path.tr.roadWidth/2+1.09,'Guardrail intrudes into asphalt');
    }
    g.dispose();
  }
  const route=path.samples.filter((_,i)=>i%10===0);
  const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
  for(let i=0;i<route.length-1;i++)for(let j=i+2;j<route.length-1;j++){
    if(i===0&&j===route.length-2)continue;
    const a=route[i].p,b=route[i+1].p,c=route[j].p,d=route[j+1].p;
    assert.ok(!(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0),'Track intersects itself');
  }
  let objects=0,triangles=0;api.scene.traverse(o=>{objects++;if(o.geometry)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;});
  // A controller follows the circuit using only the same gas/brake/steering inputs as the player.
  api.race.countdown=0;let steps=0,boostSeen=false,maxSpeed=0,offroadFrames=0;
  for(;steps<60*400 && ctx.PawShift.state.mode==='race';steps++){
    const p=api.player,q=api.sample(p.s),ahead=api.sample(p.s+Math.max(12,p.speed*.7));
    const desired=Math.atan2(ahead.p.x-p.model.position.x,ahead.p.z-p.model.position.z);
    const actual=q.heading+p.yaw;
    const error=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual));
    let curve=Math.abs(q.curve);for(const d of [20,40,65])curve=Math.max(curve,Math.abs(api.sample(p.s+d).curve));
    const target=Math.min(42,Math.sqrt(10*p.perf.grip*path.tr.grip/Math.max(curve,.001)));
    const right=error<-.025,left=error>.025;
    api.setHeld({KeyW:p.speed<target+.5,KeyS:p.speed>target+3,KeyD:right,KeyA:left,ShiftLeft:steps>600&&steps<660&&curve<.008});
    api.race.time+=1/60;api.stepRivals(1/60);api.stepPlayer(1/60);
    maxSpeed=Math.max(maxSpeed,p.speed);boostSeen||=p.boost;if(Math.abs(p.offset)>path.tr.roadWidth/2)offroadFrames++;
    assert.ok(Number.isFinite(p.speed)&&Number.isFinite(p.s)&&Number.isFinite(p.offset));
  }
  assert.equal(ctx.PawShift.state.mode,'result',`Track ${map} did not finish: ${JSON.stringify(ctx.PawShift.state.player)}`);
  assert.ok(api.race.paid);assert.ok(Number.isFinite(api.player.bestLap));assert.ok(api.save.records[map+'-0']>0);
  assert.ok($('position').innerHTML.includes('/ 11'));
  api.renderStandings(true);assert.equal(($('standingsRows').innerHTML.match(/role="row"/g)||[]).length,11);const timingRows=api.race.timing.rows([api.player,...api.race.rivals],api.race.time);assert.ok(timingRows.every(r=>r.gap===null||Number.isFinite(r.gap)&&r.gap>=0));
  mapReports.push({map,length:Math.round(path.length),time:+api.race.time.toFixed(1),maxKmh:Math.round(maxSpeed*3.6),offroadFrames,boostSeen,opponentsFinished:api.race.rivals.filter(r=>r.finishTime!==null).length,objects,triangles:Math.round(triangles)});
  api.backToGarage();assert.equal(ctx.PawShift.state.mode,'garage');
}
const opponentPace=[];
for(let difficulty=0;difficulty<3;difficulty++){
  api.save.difficulty=difficulty;api.startRace();
  for(let i=0;i<600;i++){api.race.time+=1/60;api.stepRivals(1/60);}
  opponentPace.push(api.race.rivals.reduce((sum,b)=>sum+b.s,0));api.backToGarage();
}
assert.ok(opponentPace[0]<opponentPace[1]&&opponentPace[1]<opponentPace[2]);
// All cat models can enter a race; controls affect speed, steering and the nitro resource.
for(let id=0;id<11;id++){
  api.save.track=3;api.selectCat(id);api.startRace();api.race.countdown=0;api.setHeld({KeyW:true});
  const roster=[api.player,...api.race.rivals],counts=Array(11).fill(0);roster.forEach(r=>counts[r.id]++);
  assert.deepEqual(counts,Array(11).fill(1));assert.equal(api.race.rivals.filter(b=>b.id===id).length,0);
  assert.equal(new Set(roster.map(r=>r.uid)).size,11);
  for(let a=0;a<roster.length;a++)for(let b=a+1;b<roster.length;b++)assert.ok(Math.hypot(roster[a].s-roster[b].s,roster[a].offset-roster[b].offset)>5,'Starting grid overlap');
  for(let i=0;i<120;i++){api.race.time+=1/60;api.stepRivals(1/60);api.stepPlayer(1/60);}assert.ok(api.player.speed>10,'Cat '+id+' must accelerate with the grid moving: '+JSON.stringify(ctx.PawShift.state.player));
  api.setHeld({KeyW:true,ShiftLeft:true});const nitro=api.player.nitro;api.stepPlayer(.05);assert.ok(api.player.boost);assert.ok(api.player.nitro<nitro);
  api.setHeld({KeyW:true,KeyD:true});api.stepPlayer(.1);assert.ok(api.player.steer<0);
  api.resetPlayer();assert.equal(api.player.offset,0);assert.equal(api.player.yaw,0);
  api.pauseGame();assert.equal(ctx.PawShift.state.mode,'paused');api.resumeGame();assert.equal(ctx.PawShift.state.mode,'race');api.backToGarage();
}
const models=vm.runInContext('CAT_MODELS',ctx);
for(let id=0;id<11;id++){
  const model=models.resources.get(id);assert.ok(model);
  const embedded=Buffer.from(model.source.split(',')[1],'base64'),original=fs.readFileSync('assets/cats/cat-'+id+'.jpg');
  assert.ok(embedded.equals(original),'Photo pixels must come from the original JPG bytes');
  assert.equal(model.photo.image.src,model.source);assert.ok(model.photo.userData.sharedCatResource);
  model.template.traverse(o=>{if(o.geometry){assert.ok(Array.from(o.geometry.attributes.position.array).every(Number.isFinite),'Invalid 3D vertices');if(o.geometry.attributes.normal)assert.ok(Array.from(o.geometry.attributes.normal.array).every(Number.isFinite));}});
  model.template.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model.template).getSize(new THREE.Vector3());
  assert.ok(bounds.x>1.5&&bounds.y>1.5&&bounds.z>2,'Cat must have volume on all three axes');
  const body=model.template.getObjectByName('body');body.geometry.computeBoundingBox();const b=body.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(body.scale);assert.ok(Math.min(b.x,b.y,b.z)>(id===9?.4:1),'Body must be a real 3D mesh: '+id);
  assert.ok(model.template.getObjectByName('face').material.map===model.photo);
  const facial=model.template.getObjectByName('face').material,shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};facial.onBeforeCompile(shader);
  assert.ok(shader.uniforms.coatPhoto.value===model.photo);assert.ok(shader.vertexShader.includes('vCoatUv=coatUV'));assert.ok(shader.fragmentShader.includes('mix(coatSample,faceSample.rgb,faceWeight)'));
  assert.ok(!shader.fragmentShader.includes('#include <map_fragment>'));assert.ok(model.template.getObjectByName('face').geometry.attributes.coatUV);
  for(let i=0;i<4;i++)assert.ok(model.template.getObjectByName('wheelRoll'+i));
}
assert.equal(models.resources.get(6).template.getObjectByName('tail').children.filter(o=>o.geometry?.type==='TubeGeometry').length,9);
assert.equal(models.resources.get(9).template.children.filter(o=>o.name==='breadSlice'||o.name==='body').length,6);
assert.ok(!models.resources.get(7).template.getObjectByName('string'),'Balloon cat must have no string');
// Gas is explicit. Brakes win over gas and never engage reverse, including after a long hold.
const physics=vm.runInContext('VEHICLE_PHYSICS',ctx);
for(let id=0;id<11;id++)for(const initial of [0,10,40,80])for(const braking of [false,true]){
  let speed=initial;for(let i=0;i<900;i++){const next=physics.stepSpeed(speed,{throttle:braking,brake:braking,boost:braking,performance:api.perf(id)},1/60);assert.ok(next<=speed&&next>=0,'Uncommanded acceleration or reverse');speed=next;}assert.equal(speed,0);
  assert.equal(physics.stepSpeed(speed,{throttle:false,brake:false,boost:false,performance:api.perf(id)},1/60),0);
}
// Releasing the throttle now produces engine braking and never starts reversing.
api.save.track=3;api.selectCat(0);api.startRace();api.player.s=50;api.player.offset=0;api.player.yaw=0;api.player.speed=40;api.setHeld({});
for(let i=0;i<60;i++){api.race.time+=1/60;api.stepPlayer(1/60);}
assert.ok(api.player.speed<23&&api.player.speed>10,'Coasting should slow the cat noticeably in one second');
for(let i=0;i<600;i++){api.race.time+=1/60;api.stepPlayer(1/60);assert.ok(api.player.speed>=0);}
assert.equal(api.player.speed,0);
api.setHeld({KeyW:true,KeyS:true,ShiftLeft:true});for(let i=0;i<120;i++)api.stepPlayer(1/60);assert.equal(api.player.speed,0);assert.equal(api.player.boost,false);
api.setHeld({});for(let i=0;i<120;i++)api.stepPlayer(1/60);assert.equal(api.player.speed,0);api.backToGarage();
// Regression: evaluate actual projected motion through the game's chase camera.
// This catches mirrored A/D controls that sign-only physics checks cannot detect.
api.save.track=3;api.save.difficulty=0;api.selectCat(0);
function projectedMotion(key){
  api.startRace();const p=api.player;p.s=50;p.offset=0;p.yaw=0;p.speed=15;api.placeRacer(p);api.updateRaceCamera(.016,true);
  const camera=api.camera.clone();camera.updateMatrixWorld(true);
  api.setHeld({KeyW:true,...(key?{[key]:true}:{})});
  for(let i=0;i<20;i++){api.race.time+=1/60;api.stepPlayer(1/60);}
  const x=p.model.position.clone().project(camera).x;api.backToGarage();return x;
}
const forward=projectedMotion();
assert.ok(projectedMotion('KeyD')>forward+.001,'D must move right on screen');
assert.ok(projectedMotion('KeyA')<forward-.001,'A must move left on screen');
assert.ok(projectedMotion('ArrowRight')>forward+.001,'Right arrow must move right on screen');
assert.ok(projectedMotion('ArrowLeft')<forward-.001,'Left arrow must move left on screen');
// Finishing last must still award coins and show all eleven rows.
api.startRace();const creditsBeforeLast=api.save.credits;
api.race.rivals.forEach((b,i)=>{b.finishTime=100+i;});api.race.time=200;
api.player.s=api.race.total+1;api.setHeld({});api.stepPlayer(1/60);
assert.equal(ctx.PawShift.state.mode,'result');assert.equal(api.save.credits-creditsBeforeLast,190);
assert.equal(($('leaderboard').innerHTML.match(/leader-row /g)||[]).length,11);
assert.ok($('resultSubtitle').textContent.includes('11 / 11'));
assert.equal(api.player.model.userData.is3D,true);assert.ok(!api.player.model.userData.photoRig);
const modelRotation=api.player.model.quaternion.clone();api.camera.position.x+=10;api.camera.lookAt(api.player.model.position);assert.ok(modelRotation.equals(api.player.model.quaternion),'3D cat must retain its own orientation');
api.backToGarage();
api.setLanguage('uk');api.setLanguage('ru'); // Language changes after a race must still work.
// Translation dictionaries must cover exactly the same interface keys.
vm.runInContext(`for(const language of ['uk','en']){const a=Object.keys(TEXT.ru),b=Object.keys(TEXT[language]);if(a.some(k=>!b.includes(k))||a.length!==b.length)throw new Error('Missing translation '+language);}`,ctx);
// Check that the distributed single HTML executes and contains all original photographs.
const packed=fs.readFileSync('../PAW-SHIFT.html','utf8');
assert.ok(!/<(?:script|link)[^>]+(?:src|href)="(?:vendor|styles|layout|data|game)/.test(packed));
const scripts=[...packed.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);assert.equal(scripts.length,11);
const packedCtx=vm.createContext({...ctx});packedCtx.window=packedCtx;
vm.runInContext(scripts[0],packedCtx);packedCtx.THREE.WebGLRenderer=THREE.WebGLRenderer;
for(const script of scripts.slice(1))vm.runInContext(script,packedCtx);
assert.equal(packedCtx.PawShift.state.mode,'garage');assert.equal(packedCtx.PAW_PHOTOS.length,11);
assert.ok(packedCtx.PAW_PHOTOS.every(p=>p.startsWith('data:image/jpeg;base64,')));
assert.equal(packedCtx.PawShift.state.steeringSensitivity,api.save.steeringSensitivity);assert.equal(packedCtx.PawShift.state.standingsVisible,api.save.standingsVisible);
(async()=>{
  // Boot through the asynchronous, sandboxed desktop save bridge, rather than browser localStorage.
  let nativeSaved=null,imported;
  const initial={language:'uk',cat:7,track:2,difficulty:1,credits:9876,names:{7:'Кіра'},upgrades:{7:[2,3,4]},records:{'2-1':188.4},sound:false,steeringSensitivity:1.65,standingsVisible:false,layoutVersion:2};
  const desktopCtx=vm.createContext({...ctx,PawDesktop:{loadProgress:async()=>initial,saveProgress:async data=>{nativeSaved=JSON.parse(JSON.stringify(data));return {ok:true};},onProgressImported:fn=>{imported=fn;}}});desktopCtx.window=desktopCtx;
  vm.runInContext(scripts[0],desktopCtx);desktopCtx.THREE.WebGLRenderer=THREE.WebGLRenderer;
  for(const script of scripts.slice(1))await vm.runInContext(script,desktopCtx);
  assert.equal(desktopCtx.PawShift.state.mode,'garage');assert.equal(desktopCtx.PawShift.state.cat,7);assert.equal(desktopCtx.PawShift.state.credits,9876);assert.equal(desktopCtx.PawShift.state.language,'uk');assert.equal(desktopCtx.PawShift.state.steeringSensitivity,1.65);assert.deepEqual(nativeSaved.upgrades,initial.upgrades);
  imported({...initial,cat:10,credits:6543,steeringSensitivity:.5});assert.equal(desktopCtx.PawShift.state.cat,10);assert.equal(desktopCtx.PawShift.state.credits,6543);assert.equal(nativeSaved.steeringSensitivity,.5);
  THREE.WebGLRenderer=realRenderer;
  console.log(JSON.stringify({status:'PASS',checks:'desktop save bridge, browser-to-desktop progress import, native save persistence; recorded timing, saved sensitivity, bot personalities; 11 volumetric cats, guardrails, brakes, camera-projected steering, 5 full races, difficulty, translations, upgrades, nitro and offline HTML',maps:mapReports,opponentPace:opponentPace.map(n=>Math.round(n))},null,2));
})().catch(error=>{THREE.WebGLRenderer=realRenderer;console.error(error);process.exitCode=1;});
