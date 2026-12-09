'use strict';
const APP_URL='pawshift://game/index.html';
function isAppURL(value){try{const u=new URL(value);return u.protocol==='pawshift:'&&u.hostname==='game'&&u.pathname==='/index.html'&&!u.username&&!u.password&&!u.port&&!u.search;}catch{return false;}}
function trustedEvent(event,window){return !!window&&!window.isDestroyed()&&event.sender===window.webContents&&event.senderFrame===window.webContents.mainFrame&&isAppURL(event.senderFrame.url);}
module.exports={APP_URL,isAppURL,trustedEvent};
