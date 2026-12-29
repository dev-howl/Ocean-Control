import {packager} from '@electron/packager';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=process.argv[2]||'darwin-arm64';
if(!['darwin-arm64','darwin-x64','darwin-universal','win32-x64','win32-arm64'].includes(target))throw Error('Unsupported target');
const [platform,arch]=target.split('-');const caches=process.argv[3],out=process.argv[4];if(!caches||!out)throw Error('Usage: package-desktop.mjs target runtime-cache out');
const staging=await fs.mkdtemp(path.join(os.tmpdir(),'ocean-desktop-packager-')),runtime=path.join(staging,'runtime');
if(target==='darwin-universal'){
 await fs.mkdir(runtime);
 execFileSync('/usr/bin/lipo',['-create',path.join(caches,'darwin-arm64','node'),path.join(caches,'darwin-x64','node'),'-output',path.join(runtime,'node')]);
 await fs.copyFile(path.join(caches,'darwin-arm64','Node-LICENSE.txt'),path.join(runtime,'Node-LICENSE.txt'));
}else{
 const source=path.join(caches,(platform==='win32'?'win':platform)+'-'+arch);
 await fs.cp(source,runtime,{recursive:true});
}
try{
 const paths=await packager({dir:root,name:'Ocean Control Desktop',platform,arch,electronVersion:'45.8.2',out,overwrite:false,prune:true,asar:false,
 appBundleId:'dev.howl.ocean-control.desktop',appVersion:'0.9.1',buildVersion:'0.9.1',
 icon:platform==='darwin'?path.join(root,'desktop','OceanControl.icns'):path.join(root,'desktop','icon.ico'),
 extraResource:[runtime],ignore:[/^\/\.git(?:\/|$)/,/^\/\.local-data(?:\/|$)/,/^\/local-config\.json$/,/^\/Share(?:\/|$)/,/^\/capture\.mjs$/,/^\/docs(?:\/|$)/,/^\/desktop\/package-desktop\.mjs$/,/^\/.*\.test\.mjs$/,/^\/desktop\/desktop\.test\.cjs$/],
 win32metadata:{CompanyName:'Howl Dev',FileDescription:'Ocean Control Desktop',ProductName:'Ocean Control',OriginalFilename:'Ocean Control Desktop.exe'},
 });
 if(platform==='darwin'){
  const appPath=path.join(paths[0],'Ocean Control Desktop.app');
  execFileSync('/usr/bin/codesign',['--force','--deep','--sign','-',appPath]);
  execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',appPath]);
 }else{
  await fs.writeFile(path.join(paths[0],'Open Demo.cmd'),'@echo off\r\nstart "" "%~dp0Ocean Control Desktop.exe" --demo\r\n',{encoding:'utf8'});
 }
 console.log(JSON.stringify({ok:true,target,paths}));
}finally{await fs.rm(staging,{recursive:true,force:true});}
