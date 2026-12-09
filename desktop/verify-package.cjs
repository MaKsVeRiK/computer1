'use strict';
// Check the actual distributable, including resources outside the ASAR archive.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const builder=path.dirname(require.resolve('electron-builder/package.json'));
const appBuilder=path.dirname(require.resolve('app-builder-lib/package.json',{paths:[builder]}));
const asar=require(require.resolve('@electron/asar',{paths:[appBuilder]}));
const archives=[];
function scan(directory,depth=0){
  for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
    const file=path.join(directory,entry.name);
    if(entry.isDirectory()&&depth<4)scan(file,depth+1);
    else if(entry.isFile()&&entry.name==='app.asar')archives.push(file);
  }
}
scan(path.join(root,'release'));assert.ok(archives.length,'No packaged application found');
const files=['desktop/main.cjs','desktop/preload.cjs','desktop/save-store.cjs','desktop/security.cjs','desktop/game.html','cat-racer/save-data.js'];
for(const archive of archives){
  for(const file of files)assert.deepEqual(asar.extractFile(archive,file),fs.readFileSync(path.join(root,file)),file+' differs from the verified source');
  const manifest=JSON.parse(asar.extractFile(archive,'package.json').toString());
  assert.equal(manifest.version,require('../package.json').version);assert.equal(manifest.main,'desktop/main.cjs');
  assert.ok(!asar.listPackage(archive).some(file=>/smoke-entry|node_modules|\.build-cache/.test(file)),'Development files in distributable');
  const resources=path.dirname(archive);
  for(const [source,target]of [['desktop/branding/icon.png','icon.png'],['cat-racer/vendor/LICENSE-three.txt','licenses/Three.js.txt'],['cat-racer/assets/circuits/LICENSE.txt','licenses/circuit-data.txt']]){
    assert.deepEqual(fs.readFileSync(path.join(resources,target)),fs.readFileSync(path.join(root,source)),target+' missing or changed');
  }
  console.log('PACKAGE VERIFIED: '+path.relative(root,archive));
}
