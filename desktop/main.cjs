'use strict';
const {app,BrowserWindow,Menu,dialog,ipcMain,protocol,session}=require('electron');
const fs=require('node:fs/promises'),path=require('node:path');
const {createSaveStore,readProgress}=require('./save-store.cjs');
const {normalize,envelope}=require('../cat-racer/save-data.js');
const {APP_URL,isAppURL,trustedEvent}=require('./security.cjs');
app.setName('PAW SHIFT');if(process.platform==='win32')app.setAppUserModelId('com.pawshift.game');
protocol.registerSchemesAsPrivileged([{scheme:'pawshift',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
const words={
  ru:{game:'Игра',quit:'Выйти',view:'Вид',fullscreen:'Полный экран',progress:'Прогресс',import:'Импортировать прогресс…',export:'Экспортировать прогресс…',about:'Об игре',help:'Справка',open:'Открыть',save:'Сохранить',cancel:'Отмена',replace:'Импортировать',confirm:'Заменить текущий прогресс?',confirmDetail:'Будут загружены монеты, имена, улучшения и настройки из выбранного файла. Текущий заезд будет прерван. Прежнее сохранение останется в резервной копии.',invalid:'Не удалось прочитать сохранение. Выбери JSON-файл прогресса PAW SHIFT.',writeError:'Не удалось сохранить файл. Проверь доступ к выбранной папке.',loadError:'Не удалось загрузить игру. Переустанови приложение.',aboutText:'Гонки на котах. 11 персонажей, 5 трасс, 3 сложности.\nWASD — управление · Shift — нитро\nTab — разрывы · Esc — пауза\nF11 — полный экран'},
  uk:{game:'Гра',quit:'Вийти',view:'Вигляд',fullscreen:'Повний екран',progress:'Прогрес',import:'Імпортувати прогрес…',export:'Експортувати прогрес…',about:'Про гру',help:'Довідка',open:'Відкрити',save:'Зберегти',cancel:'Скасувати',replace:'Імпортувати',confirm:'Замінити поточний прогрес?',confirmDetail:'Буде завантажено монети, імена, поліпшення й налаштування з обраного файлу. Поточний заїзд буде перервано. Попереднє збереження залишиться в резервній копії.',invalid:'Не вдалося прочитати збереження. Обери JSON-файл прогресу PAW SHIFT.',writeError:'Не вдалося зберегти файл. Перевір доступ до обраної папки.',loadError:'Не вдалося завантажити гру. Перевстанови застосунок.',aboutText:'Гонки на котах. 11 персонажів, 5 трас, 3 складності.\nWASD — керування · Shift — нітро\nTab — розриви · Esc — пауза\nF11 — повний екран'},
  en:{game:'Game',quit:'Quit',view:'View',fullscreen:'Fullscreen',progress:'Progress',import:'Import progress…',export:'Export progress…',about:'About the game',help:'Help',open:'Open',save:'Save',cancel:'Cancel',replace:'Import',confirm:'Replace current progress?',confirmDetail:'Coins, names, upgrades and settings will be loaded from the selected file. The current race will end. The previous save will remain in the backup file.',invalid:'Could not read this save. Choose a PAW SHIFT progress JSON file.',writeError:'Could not save the file. Check access to the selected folder.',loadError:'Could not load the game. Please reinstall the application.',aboutText:'Cat racing. 11 characters, 5 circuits, 3 difficulties.\nWASD — drive · Shift — nitro\nTab — timing · Esc — pause\nF11 — fullscreen'}
};
let window=null,store=null,menuLanguage=null,flushed=false;
const text=()=>words[store?.get()?.language]||words.ru;
function toggleFullscreen(){if(window&&!window.isDestroyed())window.setFullScreen(!window.isFullScreen());}
async function exportProgress(data){
  const t=text();try{
    await store.flush();const value=normalize(data||store.get()||{credits:1500});
    const result=await dialog.showSaveDialog(window,{title:t.export,defaultPath:'paw-shift-progress.json',buttonLabel:t.save,filters:[{name:'PAW SHIFT JSON',extensions:['json']}]});
    if(result.canceled||!result.filePath)return {ok:false,cancelled:true};
    await fs.writeFile(result.filePath,JSON.stringify(envelope(value),null,2),'utf8');return {ok:true};
  }catch{await dialog.showMessageBox(window,{type:'error',message:t.writeError});return {ok:false,error:'write'};}
}
async function importProgress(){
  const t=text();try{
    const result=await dialog.showOpenDialog(window,{title:t.import,buttonLabel:t.open,properties:['openFile'],filters:[{name:'PAW SHIFT JSON',extensions:['json']}]});
    if(result.canceled||!result.filePaths[0])return {ok:false,cancelled:true};
    const data=await readProgress(result.filePaths[0]);
    const confirmation=await dialog.showMessageBox(window,{type:'question',message:t.confirm,detail:t.confirmDetail,buttons:[t.cancel,t.replace],defaultId:0,cancelId:0});
    if(confirmation.response!==1)return {ok:false,cancelled:true};
    await store.save(data);refreshMenu();window.webContents.send('paw:progress-imported',data);return {ok:true};
  }catch{await dialog.showMessageBox(window,{type:'error',message:t.invalid});return {ok:false,error:'invalid'};}
}
function refreshMenu(){
  const language=store?.get()?.language||'ru';if(menuLanguage===language)return;menuLanguage=language;const t=text();
  const template=[];
  if(process.platform==='darwin')template.push({label:app.name,submenu:[{role:'about'},{type:'separator'},{role:'services'},{type:'separator'},{role:'hide'},{role:'hideOthers'},{role:'unhide'},{type:'separator'},{role:'quit',label:t.quit}]});
  else template.push({label:t.game,submenu:[{label:t.quit,role:'quit',accelerator:'Alt+F4'}]});
  template.push({label:t.view,submenu:[{label:t.fullscreen,accelerator:process.platform==='darwin'?'Control+Command+F':'F11',click:toggleFullscreen}]},
    {label:t.progress,submenu:[{label:t.export,click:()=>exportProgress()},{label:t.import,click:()=>importProgress()}]},
    {label:t.help,submenu:[{label:t.about,click:()=>dialog.showMessageBox(window,{type:'info',title:'PAW SHIFT',message:'PAW SHIFT '+app.getVersion(),detail:t.aboutText})}]});
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
function registerIPC(){
  const handle=(channel,fn)=>ipcMain.handle(channel,async(event,...args)=>{if(!trustedEvent(event,window))throw new Error('Untrusted window');return fn(...args);});
  handle('paw:load-progress',async()=>{await store.flush();return store.get();});
  handle('paw:save-progress',async data=>{try{await store.save(data);refreshMenu();return {ok:true};}catch{return {ok:false,error:'write'};}});
  handle('paw:export-progress',exportProgress);handle('paw:import-progress',importProgress);
}
async function createWindow(){
  window=new BrowserWindow({title:'PAW SHIFT',width:1440,height:900,minWidth:960,minHeight:640,show:false,backgroundColor:'#171d17',autoHideMenuBar:process.platform!=='darwin',icon:app.isPackaged?path.join(process.resourcesPath,'icon.png'):path.join(__dirname,'branding/icon.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,webviewTag:false,devTools:!app.isPackaged}});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',(event,url)=>{if(!isAppURL(url))event.preventDefault();});
  window.webContents.on('will-attach-webview',event=>event.preventDefault());
  window.webContents.on('before-input-event',(event,input)=>{if(process.platform==='darwin'&&input.type==='keyDown'&&input.key==='F11'&&!input.isAutoRepeat){event.preventDefault();toggleFullscreen();}});
  window.once('ready-to-show',()=>window?.show());window.on('closed',()=>{window=null;});
  await window.loadURL(APP_URL);
}
if(!app.requestSingleInstanceLock()){app.quit();}else{
  app.on('second-instance',()=>{if(window){if(window.isMinimized())window.restore();window.show();window.focus();}});
  app.whenReady().then(async()=>{
    store=await createSaveStore(path.join(app.getPath('userData'),'progress.json'));
    const html=await fs.readFile(path.join(__dirname,'game.html'));
    protocol.handle('pawshift',request=>isAppURL(request.url)?new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}}):new Response('Not found',{status:404}));
    session.defaultSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
    session.defaultSession.setPermissionCheckHandler(()=>false);
    session.defaultSession.webRequest.onBeforeRequest({urls:['<all_urls>']},(details,callback)=>callback({cancel:!isAppURL(details.url)&&!details.url.startsWith('data:')&&!details.url.startsWith('devtools:')}));
    registerIPC();refreshMenu();await createWindow();
    app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow().catch(()=>dialog.showErrorBox('PAW SHIFT',text().loadError));});
  }).catch(error=>{console.error(error);dialog.showErrorBox('PAW SHIFT',text().loadError);app.quit();});
  app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
  app.on('before-quit',event=>{if(store&&!flushed){event.preventDefault();store.flush().finally(()=>{flushed=true;app.quit();});}});
}
