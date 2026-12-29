'use strict';
const {app,BrowserWindow,Tray,Menu,Notification,nativeImage,dialog,session}=require('electron');
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises'),fss=require('node:fs'),path=require('node:path'),os=require('node:os');
const {attentionKeys,newAttention,isTrustedUrl,validServer}=require('./policy.cjs');
const demo=process.argv.includes('--demo'),test=process.argv.includes('--self-test'),background=process.argv.includes('--background');
const mode=demo?'demo-only':'live',port=test?17991:(demo?17868:17866),origin='http://127.0.0.1:'+port,entry=origin+(demo?'/?demo=1':'/');
const home=os.homedir(),root=path.resolve(__dirname,'..'),stateBase=process.platform==='win32'?path.join(process.env.LOCALAPPDATA||path.join(home,'AppData','Local'),'Ocean Control'):process.platform==='darwin'?path.join(home,'Library','Application Support','Ocean Control'):path.join(process.env.XDG_DATA_HOME||path.join(home,'.local','share'),'OceanControl');
if(test){if(!demo)throw Error('Self-test requires the isolated demo mode');app.setPath('userData',process.env.OCEAN_DESKTOP_TEST_STATE||path.join(os.tmpdir(),'ocean-desktop-selftest-'+process.pid));}
else app.setPath('userData',path.join(app.getPath('appData'),'Ocean Control Desktop'));
app.setName('Ocean Control');
if(process.platform==='win32')app.setAppUserModelId('dev.howl.ocean-control.desktop');
const settingsPath=()=>path.join(app.getPath('userData'),'desktop-settings.json');
let prefs={notifications:false,closeToTray:true},window,tray,child=null,owned=false,quitting=false,quitPending=false,pollTimer,checking=false,baseline=null,language='en',activeNote=null,serverReady=false;
const t=(en,tr)=>language==='tr'?tr:en;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function getJSON(url,timeout=3500){const r=await fetch(url,{signal:AbortSignal.timeout(timeout),redirect:'error'});if(!r.ok)throw Error('HTTP '+r.status);return r.json();}
async function probe(){try{return await getJSON(origin+'/api/health',1700);}catch{return null;}}
async function readObject(f){try{let st=await fs.lstat(f);if(!st.isFile()||st.isSymbolicLink()||st.size>65536)return {};return JSON.parse(await fs.readFile(f,'utf8'));}catch{return {};}}
async function loadPrefs(){const saved=await readObject(settingsPath());prefs={notifications:saved.notifications===true,closeToTray:saved.closeToTray!==false};}
async function savePrefs(){await fs.mkdir(path.dirname(settingsPath()),{recursive:true,mode:0o700});const tmp=settingsPath()+'.tmp';await fs.writeFile(tmp,JSON.stringify(prefs,null,2),{mode:0o600});await fs.rename(tmp,settingsPath());}
function runtime(){const file=process.platform==='win32'?'node.exe':'node';let p=app.isPackaged?path.join(process.resourcesPath,'runtime',file):process.env.OCEAN_DESKTOP_NODE;if(!p||!fss.existsSync(p))throw Error('Bundled Node runtime was not found.');return p;}
async function startBackend(){
 if(serverReady&&validServer(await probe(),mode))return;
 const existing=await probe();
 if(existing){
  if(!validServer(existing,mode))throw Error(existing.product==='Ocean Control'?'An older Ocean Control monitor is already running. Quit the old monitor, then launch the updated desktop app.':'The local dashboard port is occupied by a different service. Close that service before starting Ocean Control.');
  if(test)throw Error('Test port already in use');
  owned=false;serverReady=true;return;
 }
 let stateDir=test?path.join(app.getPath('userData'),'test-data'):path.join(stateBase,demo?'demo-data':'data');
 let config=test?path.join(app.getPath('userData'),'test-config.json'):path.join(stateBase,'local-config.json');
 let registry=test?path.join(app.getPath('userData'),'test-registry'):undefined;
 // Existing portable data is shared. A local owner-only connection override can reuse a previous
 // source install without putting machine-specific paths in the distributed package.
 if(!demo){
  const local=await readObject(path.join(stateBase,'desktop-connection.json'));
  if(typeof local.configPath==='string'&&path.isAbsolute(local.configPath)&&fss.existsSync(local.configPath))config=local.configPath;
  if(typeof local.stateDir==='string'&&path.isAbsolute(local.stateDir))stateDir=local.stateDir;
 }
 await fs.mkdir(stateDir,{recursive:true,mode:0o700});
 const env={...process.env,OCEAN_CONTROL_PORT:String(port),OCEAN_CONTROL_DEMO_ONLY:demo?'1':'0',OCEAN_CONTROL_STATE_DIR:stateDir,OCEAN_CONTROL_CONFIG:config,OCEAN_CONTROL_PORTABLE:'0',OCEAN_CONTROL_DESKTOP:'1',...(registry?{OCEAN_CONTROL_REGISTRY_DIR:registry}:{})};
 delete env.ELECTRON_RUN_AS_NODE;
 // Only application-bundled native Node is used. Do not pipe provider records to the shell.
 const logfile=path.join(stateDir,'desktop-server.log'),fd=fss.openSync(logfile,'a',0o600);
 try{child=spawn(runtime(),[path.join(root,'server.mjs')],{cwd:root,env,stdio:['ignore',fd,fd],windowsHide:true});}finally{fss.closeSync(fd);}
 owned=true;let exitErr=null;child.on('error',err=>{exitErr=err;serverReady=false;});
 child.on('exit',()=>{serverReady=false;if(!quitting&&window&&!window.isDestroyed()){window.setTitle('Ocean Control — monitor stopped');refreshMenus();}});
 for(let i=0;i<80;i++){if(exitErr||child.exitCode!==null)break;if(validServer(await probe(),mode)){serverReady=true;return;}await sleep(200);}
 if(child&&child.exitCode===null)child.kill();throw Error('The Ocean Control local monitor did not start. Check the local log.');
}
async function stopOwned(){
 if(!owned||!child||child.exitCode!==null)return;
 const p=child;try{p.kill('SIGTERM');}catch{}
 for(let i=0;i<25&&p.exitCode===null;i++)await sleep(100);
 if(p.exitCode===null)try{p.kill('SIGKILL');}catch{}
 owned=false;serverReady=false;
}
function loginSupported(){return app.isPackaged&&['darwin','win32'].includes(process.platform)&&!test;}
function loginSettings(){try{return loginSupported()?app.getLoginItemSettings({path:process.execPath,args:['--background']}).openAtLogin:false;}catch{return false;}}
function setLogin(enabled){if(!loginSupported())return;try{app.setLoginItemSettings({openAtLogin:enabled,path:process.execPath,args:['--background']});}catch{dialog.showErrorBox('Ocean Control',t('Unable to change login settings.','Başlangıç ayarı değiştirilemedi.'));}refreshMenus();}
function activate(){if(!window||window.isDestroyed())return;window.show();window.restore();window.focus();}
async function restart(){try{await startBackend();await window.loadURL(entry);activate();refreshMenus();}catch(e){dialog.showErrorBox('Ocean Control',e.message);}}
async function refresh(){if(!serverReady||!validServer(await probe(),mode)){serverReady=false;await restart();return;}if(window&&!window.isDestroyed())await window.webContents.reload();}
function menuItems(){
 return [
  {label:t('Open dashboard','Paneli aç'),click:activate},
  {label:serverReady?t('Refresh dashboard','Paneli yenile'):t('Restart monitor','İzlemeyi yeniden başlat'),click:refresh},
  {type:'separator'},
  {label:t('Desktop notifications','Masaüstü bildirimleri'),type:'checkbox',checked:prefs.notifications,enabled:!demo&&Notification.isSupported(),click:async item=>{prefs.notifications=item.checked;baseline=null;await savePrefs();refreshMenus();}},
  {label:t('Keep running in tray','Menü çubuğunda çalışmaya devam et'),type:'checkbox',checked:prefs.closeToTray,enabled:!!tray,click:async item=>{prefs.closeToTray=item.checked;await savePrefs();refreshMenus();}},
  {label:t('Start at login','Bilgisayar açılınca başlat'),type:'checkbox',checked:loginSettings(),enabled:loginSupported(),click:item=>setLogin(item.checked)},
  {type:'separator'},{label:t('Quit Ocean Control','Ocean Control’den çık'),accelerator:process.platform==='darwin'?'Command+Q':'Alt+F4',click:()=>app.quit()}
 ];
}
function refreshMenus(){
 if(tray&&!tray.isDestroyed())tray.setContextMenu(Menu.buildFromTemplate(menuItems()));
 const template=[{label:'Ocean Control',submenu:menuItems()},{label:t('Edit','Düzenle'),submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},{label:t('View','Görünüm'),submenu:[{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]}];
 Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
async function syncLanguage(){if(!window||window.isDestroyed()||!isTrustedUrl(window.webContents.getURL(),origin))return;try{const next=await window.webContents.executeJavaScript("document.documentElement.lang === 'tr' ? 'tr' : 'en'");if(next!==language){language=next;refreshMenus();}}catch{}}
function configureWindow(){
 const ses=session.fromPartition('persist:ocean-control-desktop');
 ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
 ses.setPermissionCheckHandler(()=>false);
 ses.webRequest.onBeforeRequest((d,callback)=>{const u=d.url;callback({cancel:!(isTrustedUrl(u,origin)||u.startsWith('data:')||u.startsWith('blob:'+origin))});});
 window=new BrowserWindow({width:1550,height:950,minWidth:900,minHeight:620,show:false,title:'Ocean Control',backgroundColor:'#08121b',icon:path.join(__dirname,'icon.png'),webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,webviewTag:false,webSecurity:true,devTools:!app.isPackaged}});
 window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 window.webContents.on('will-navigate',(e,url)=>{if(!isTrustedUrl(url,origin))e.preventDefault();});
 window.webContents.on('will-redirect',(e,url)=>{if(!isTrustedUrl(url,origin))e.preventDefault();});
 window.webContents.on('will-attach-webview',e=>e.preventDefault());
 window.webContents.on('did-finish-load',()=>{syncLanguage();window.setTitle('Ocean Control');});
 window.on('close',e=>{if(!quitting&&prefs.closeToTray&&tray){e.preventDefault();window.hide();}else if(!quitting){e.preventDefault();app.quit();}});
 window.once('ready-to-show',()=>{if(!test&&!background)window.show();});
}
function configureTray(){try{let img=nativeImage.createFromPath(path.join(__dirname,process.platform==='darwin'?'tray.png':'icon.png')).resize({width:20,height:20});if(process.platform==='darwin')img.setTemplateImage(true);tray=new Tray(img);tray.setToolTip('Ocean Control');tray.on('click',activate);tray.on('double-click',activate);}catch{tray=null;}refreshMenus();}
async function poll(){
 if(checking||quitting)return;checking=true;
 try{
  await syncLanguage();
  if(demo||!prefs.notifications){baseline=null;return;}
  if(!validServer(await probe(),mode)){baseline=null;return;}
  const data=await getJSON(origin+'/api/snapshot',45000);const current=attentionKeys(data);
  if(baseline){const n=newAttention(baseline,current),count=n.blocked+n.unconfirmed+n.decision;
   if(count&&Notification.isSupported()){
    const body=[n.blocked?t(n.blocked+' reported blocker(s)',n.blocked+' bildirilen engel'):null,n.unconfirmed?t(n.unconfirmed+' unconfirmed update(s)',n.unconfirmed+' teyit edilmemiş güncelleme'):null,n.decision?t(n.decision+' decision(s) needed',n.decision+' karar bekliyor'):null].filter(Boolean).join(' · ');
    activeNote=new Notification({title:'Ocean Control',body,silent:true});activeNote.on('click',()=>{activate();window.loadURL(origin+'/#inbox');});activeNote.show();
   }
  }baseline=current;
 }catch{}finally{checking=false;}
}
async function selfTest(){
 // Tests use an isolated demo backend and a private renderer partition. No live scan.
 const deadline=Date.now()+15000;let h='';
 while(Date.now()<deadline){h=await window.webContents.executeJavaScript("document.querySelector('main h1')?.textContent?.trim() || ''");if(h)break;await sleep(200);}
 if(h!=='Project overview'&&h!=='Projelere genel bakış')throw Error('Demo UI did not load: '+h);
 const health=await probe();if(!validServer(health,mode))throw Error('Backend mode incorrect');
 let blocked=false;try{await getJSON(origin+'/api/snapshot');}catch(e){blocked=e.message==='HTTP 403';}if(!blocked)throw Error('Demo exposed a live endpoint');
 if(prefs.notifications||loginSettings())throw Error('Unexpected opt-in settings');
 const result={ok:true,platform:process.platform,arch:process.arch,heading:h,server:health.mode,owned,window:!!window,tray:!!tray,notifications:prefs.notifications,login:loginSettings(),sandbox:window.webContents.getLastWebPreferences().sandbox,nodeIntegration:window.webContents.getLastWebPreferences().nodeIntegration};
 if(!result.sandbox||result.nodeIntegration||!result.tray)throw Error('Desktop isolation or tray check failed');window.close();result.closeToTray=!window.isDestroyed();if(!result.closeToTray)throw Error('Close did not preserve tray');
 const out=process.env.OCEAN_DESKTOP_TEST_OUT;if(out){await fs.writeFile(out,JSON.stringify(result,null,2));await fs.writeFile(out+'.png',(await window.webContents.capturePage()).toPNG());}
 console.log('PASS_DESKTOP '+JSON.stringify(result));app.quit();
}
const lock=app.requestSingleInstanceLock();if(!lock){app.quit();}else{
 app.on('second-instance',()=>activate());app.on('activate',()=>activate());app.on('window-all-closed',()=>{if(!tray)app.quit();});
 app.on('before-quit',e=>{if(quitPending)return;e.preventDefault();quitPending=true;quitting=true;clearInterval(pollTimer);stopOwned().finally(()=>app.quit());});
 app.whenReady().then(async()=>{
  await loadPrefs();await startBackend();configureWindow();configureTray();await window.loadURL(entry);pollTimer=setInterval(poll,30000);if(test)await selfTest();else poll();
 }).catch(async e=>{console.error('Ocean Control:',e.message);if(test){const out=process.env.OCEAN_DESKTOP_TEST_OUT;if(out)await fs.writeFile(out,JSON.stringify({ok:false,error:e.message}));app.exit(1);}else{dialog.showErrorBox('Ocean Control',e.message);app.quit();}});
}
