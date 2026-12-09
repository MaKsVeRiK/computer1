'use strict';
const path=require('node:path'),{spawnSync}=require('node:child_process');
const run=spawnSync(process.execPath,['verify.cjs'],{cwd:path.resolve(__dirname,'../cat-racer'),stdio:'inherit'});
process.exitCode=run.status??1;
