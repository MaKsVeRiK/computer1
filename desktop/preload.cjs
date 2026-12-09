'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('PawDesktop',{
  platform:process.platform,
  loadProgress:()=>ipcRenderer.invoke('paw:load-progress'),
  saveProgress:data=>ipcRenderer.invoke('paw:save-progress',data),
  exportProgress:data=>ipcRenderer.invoke('paw:export-progress',data),
  importProgress:()=>ipcRenderer.invoke('paw:import-progress'),
  onProgressImported(callback){const listener=(_event,data)=>callback(data);ipcRenderer.on('paw:progress-imported',listener);return ()=>ipcRenderer.removeListener('paw:progress-imported',listener);}
});
