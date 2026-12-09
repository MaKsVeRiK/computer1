'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {normalize,envelope}=require('../../cat-racer/save-data.js');
const {createSaveStore,readProgress}=require('../save-store.cjs');
async function temporary(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'paw-shift-test-'));t.after(async()=>{const resolved=path.resolve(dir);assert.ok(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('paw-shift-test-'));await fs.rm(resolved,{recursive:true,force:true});});return path.join(dir,'progress.json');}
const progress=()=>({language:'uk',cat:10,track:4,difficulty:2,credits:4321,names:{10:'Мей ракетка'},upgrades:{10:[2,4,1]},records:{'4-2':174.125},sound:true,steeringSensitivity:.75,standingsVisible:false,layoutVersion:2});
test('browser save and desktop export have the same round-trip format',()=>{const data=progress();assert.deepEqual(normalize(envelope(data)),data);assert.deepEqual(normalize(data),data);});
test('invalid files are rejected and out-of-range or unknown fields are contained',()=>{
  for(const data of [null,[],{}, {foo:1},{format:'other',schema:1,data:progress()},{format:'paw-shift-progress',schema:99,data:progress()}])assert.throws(()=>normalize(data));
  const data=normalize({...progress(),cat:999,credits:-25,steeringSensitivity:9,names:{10:'A\u0000very long name that is too long'},upgrades:{10:[99,-1,'3']},records:{'4-2':123,'99-0':5,'0-0':-4},payload:{command:'not retained'}});
  assert.equal(data.cat,10);assert.equal(data.credits,0);assert.equal(data.steeringSensitivity,2);assert.equal(data.names[10].length,18);assert.ok(!data.names[10].includes('\0'));assert.deepEqual(data.upgrades[10],[5,0,3]);assert.deepEqual(data.records,{'4-2':123});assert.ok(!('payload'in data));
});
test('queued saves persist the newest snapshot and survive a new process',async t=>{
  const file=await temporary(t),store=await createSaveStore(file);assert.equal(store.get(),null);
  const writes=[];for(let n=0;n<20;n++)writes.push(store.save({...progress(),credits:100+n}));await Promise.all(writes);await store.flush();
  assert.equal((await readProgress(file)).credits,119);assert.equal((await readProgress(file+'.backup')).credits,118);
  const restarted=await createSaveStore(file);assert.equal(restarted.get().credits,119);const copy=restarted.get();copy.names[10]='changed outside';assert.equal(restarted.get().names[10],'Мей ракетка');
});
test('an import keeps the previous save, and duplicate writes do not destroy that backup',async t=>{
  const file=await temporary(t),store=await createSaveStore(file);await store.save(progress());await store.save({...progress(),credits:9000});await store.save({...progress(),credits:9000});assert.equal((await readProgress(file+'.backup')).credits,4321);
});
test('corrupt or missing main save recovers from the backup',async t=>{
  const file=await temporary(t);await fs.writeFile(file+'.backup',JSON.stringify(envelope(progress())));await fs.writeFile(file,'{corrupt');
  let store=await createSaveStore(file);assert.equal(store.recovered,true);assert.deepEqual(store.get(),progress());await store.save(store.get());assert.deepEqual(await readProgress(file),progress());assert.deepEqual(await readProgress(file+'.backup'),progress());
  await fs.unlink(file);store=await createSaveStore(file);assert.deepEqual(store.get(),progress());
});
test('oversized imported files are rejected before JSON parsing',async t=>{const file=await temporary(t);await fs.writeFile(file,' '.repeat(1024*1024+1));await assert.rejects(readProgress(file),/too large/);});
