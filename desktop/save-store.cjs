'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {normalize,envelope}=require('../cat-racer/save-data.js');
const MAX_SAVE_BYTES=1024*1024;
async function readProgress(file){const stat=await fs.stat(file);if(stat.size>MAX_SAVE_BYTES)throw new Error('Progress file is too large');return normalize(JSON.parse(await fs.readFile(file,'utf8')));}
async function createSaveStore(file){
  let current=null,recovered=false,queue=Promise.resolve(),lastJSON=null;
  try{current=await readProgress(file);}catch{try{current=await readProgress(file+'.backup');recovered=true;}catch{}}
  if(current)lastJSON=JSON.stringify(current);
  function save(input){
    const data=normalize(input),json=JSON.stringify(data);
    const operation=queue.then(async()=>{
      if(json===lastJSON&&!recovered)return;
      await fs.mkdir(path.dirname(file),{recursive:true});
      const temporary=file+'.tmp';await fs.writeFile(temporary,JSON.stringify(envelope(data),null,2),'utf8');
      if(current&&!recovered)await fs.copyFile(file,file+'.backup');
      await fs.rename(temporary,file);current=data;lastJSON=json;recovered=false;
    });
    queue=operation.catch(()=>{});return operation;
  }
  return {save,flush:()=>queue,get:()=>current?JSON.parse(JSON.stringify(current)):null,get recovered(){return recovered;},file};
}
module.exports={createSaveStore,readProgress,MAX_SAVE_BYTES};
