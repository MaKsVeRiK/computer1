'use strict';
// Native Electron integration test. Uses an isolated profile and never opens the user's save.
// Run with the Electron executable, not Node. Not included in distributed applications.
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path');
const {envelope}=require('../cat-racer/save-data.js');
const output=path.resolve(__dirname,'../.build-cache/desktop-smoke');
const profile=path.join(output,'profile');fs.mkdirSync(profile,{recursive:true});
fs.writeFileSync(path.join(profile,'progress.json'),JSON.stringify(envelope({credits:4321,cat:0,language:'ru',steeringSensitivity:.75,layoutVersion:2})));
app.setPath('userData',profile);BrowserWindow.prototype.show=function(){};
const messages=[];
const timeout=setTimeout(()=>{fs.writeFileSync(path.join(output,'error.txt'),'Desktop startup timed out');app.exit(1);},30000);
app.once('browser-window-created',(_event,window)=>{
  window.webContents.on('console-message',(...args)=>{const d=args[1];messages.push(typeof d==='object'?{level:d.level,message:d.message}:{level:d,message:args[2]});});
  window.webContents.once('did-finish-load',async()=>{
    try{
      let result;
      for(let attempt=0;attempt<100;attempt++){
        result=await window.webContents.executeJavaScript(`({ready:!!window.PawShift,state:window.PawShift?.state,nodeAvailable:typeof require!=='undefined',bridgeAvailable:!!window.PawDesktop,fatal:!document.getElementById('fatal').classList.contains('hidden')})`);
        if(result.ready)break;await new Promise(resolve=>setTimeout(resolve,50));
      }
      await new Promise(resolve=>setTimeout(resolve,1200));
      result=await window.webContents.executeJavaScript(`({ready:!!window.PawShift,state:window.PawShift?.state,nodeAvailable:typeof require!=='undefined',bridgeAvailable:!!window.PawDesktop,fatal:!document.getElementById('fatal').classList.contains('hidden'),webgl:!!document.getElementById('world').getContext('webgl2')})`);
      if(!result.ready||result.state.mode!=='garage'||result.state.credits!==4321||result.state.steeringSensitivity!==.75||result.nodeAvailable||!result.bridgeAvailable||result.fatal||!result.webgl||!result.state.drawCalls)throw new Error('Desktop startup check failed: '+JSON.stringify(result));
      const image=await window.webContents.capturePage();fs.writeFileSync(path.join(output,'desktop.png'),image.toPNG());
      const shaderErrors=messages.filter(m=>/Shader Error|Refused to|Uncaught/i.test(m.message||''));if(shaderErrors.length)throw new Error(JSON.stringify(shaderErrors));
      const persisted=JSON.parse(fs.readFileSync(path.join(profile,'progress.json'),'utf8'));if(persisted.data.credits!==4321)throw new Error('Native save did not persist');
      fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({status:'PASS',...result,gpu:app.getGPUFeatureStatus(),messages},null,2));console.log('DESKTOP SMOKE PASS');clearTimeout(timeout);app.quit();
    }catch(error){fs.writeFileSync(path.join(output,'error.txt'),error.stack+'\n'+JSON.stringify(messages,null,2));console.error(error);clearTimeout(timeout);app.exit(1);}
  });
});
require('./main.cjs');
