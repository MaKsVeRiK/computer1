'use strict';
// Shared, data-only save format for the browser, Windows and macOS.
(()=>{
  const format='paw-shift-progress',schema=1;
  const number=(v,fallback,min,max)=>{const n=Number(v);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;};
  function normalize(input){
    if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid progress file');
    if('format' in input){if(input.format!==format||input.schema!==schema)throw new Error('Unsupported progress format');input=input.data;}
    if(!input||typeof input!=='object'||Array.isArray(input)||!['credits','cat','names','upgrades','records'].some(k=>Object.hasOwn(input,k)))throw new Error('This file does not contain game progress');
    const names={},upgrades={},records={};
    for(let id=0;id<11;id++){
      if(typeof input.names?.[id]==='string')names[id]=input.names[id].replace(/[\u0000-\u001f\u007f]/g,'').slice(0,18);
      if(Array.isArray(input.upgrades?.[id]))upgrades[id]=[0,1,2].map(i=>Math.floor(number(input.upgrades[id][i],0,0,5)));
    }
    if(input.layoutVersion===2&&input.records&&typeof input.records==='object')for(const [key,value]of Object.entries(input.records))if(/^[0-4]-[0-2]$/.test(key)&&Number.isFinite(value)&&value>0&&value<86400)records[key]=value;
    return {language:['ru','uk','en'].includes(input.language)?input.language:null,cat:Math.floor(number(input.cat,0,0,10)),track:Math.floor(number(input.track,3,0,4)),difficulty:Math.floor(number(input.difficulty,0,0,2)),credits:Math.floor(number(input.credits,1500,0,1e9)),names,upgrades,records,sound:input.sound===true,steeringSensitivity:number(input.steeringSensitivity??1,1,.5,2),standingsVisible:input.standingsVisible!==false,layoutVersion:2};
  }
  function envelope(data){return {format,schema,version:'0.6.0',data:normalize(data)};}
  const api={normalize,envelope,format,schema};
  if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.PAW_SAVE=api;
})();
