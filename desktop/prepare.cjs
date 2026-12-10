'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
execFileSync(process.execPath,[path.join(root,'cat-racer/build.cjs')],{cwd:root,stdio:'inherit'});
// HTML parsers normalize line endings before verifying inline script hashes.
let html=fs.readFileSync(path.join(root,'PAW-SHIFT.html'),'utf8').replace(/\r\n?/g,'\n');
const hashes=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+crypto.createHash('sha256').update(m[1]).digest('base64')+"'");
const policy="default-src 'none'; script-src "+hashes.join(' ')+"; style-src 'unsafe-inline'; img-src data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";
html=html.replace('<head>','<head>\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">');
fs.writeFileSync(path.join(__dirname,'game.html'),html);
console.log('Prepared desktop/game.html — offline assets, '+hashes.length+' trusted scripts.');
