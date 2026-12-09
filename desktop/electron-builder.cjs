module.exports={
  appId:'com.pawshift.game',
  productName:'PAW SHIFT',
  copyright:'Copyright © MAXVER',
  asar:true,
  npmRebuild:false,
  directories:{output:'release',buildResources:'desktop/branding'},
  files:['desktop/main.cjs','desktop/preload.cjs','desktop/save-store.cjs','desktop/security.cjs','desktop/game.html','cat-racer/save-data.js','package.json'],
  extraResources:[
    {from:'desktop/branding/icon.png',to:'icon.png'},
    {from:'cat-racer/vendor/LICENSE-three.txt',to:'licenses/Three.js.txt'},
    {from:'cat-racer/assets/circuits/LICENSE.txt',to:'licenses/circuit-data.txt'}
  ],
  artifactName:'PAW-SHIFT-${version}-${os}-${arch}.${ext}',
  win:{target:[{target:'nsis',arch:['x64']},{target:'zip',arch:['x64']}],icon:'desktop/branding/icon.ico'},
  nsis:{oneClick:false,perMachine:false,allowToChangeInstallationDirectory:true,createDesktopShortcut:true,createStartMenuShortcut:true,shortcutName:'PAW SHIFT',deleteAppDataOnUninstall:false,artifactName:'PAW-SHIFT-${version}-Windows-x64-Setup.${ext}'},
  mac:{target:['dmg','zip'],category:'public.app-category.games',icon:'desktop/branding/icon.icns',identity:'-',hardenedRuntime:false,notarize:false},
  dmg:{title:'PAW SHIFT',contents:[{x:140,y:200,type:'file'},{x:420,y:200,type:'link',path:'/Applications'}]}
};
