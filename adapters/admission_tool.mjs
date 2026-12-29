/* Local room-admission CLI. No provider writes. Explicit yes/no is supplied by the
   authenticated user interface; this utility does not authorize requests itself. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import crypto from 'node:crypto';
const here=path.dirname(fileURLToPath(import.meta.url));
const home=process.env.OCEAN_OFFICE_TEST_HOME||os.homedir();
const dir=process.env.OCEAN_CONTROL_REGISTRY_DIR||path.join(home,'AgentHQ','OfficeDirectory');
const decisions=path.join(dir,'admission.json'), notified=path.join(dir,'chat_notified.json'), linksFile=path.join(dir,'links.json');
const seed=path.join(here,'admission_seed.json');
const valid=id=>typeof id==='string'&&/^(?:codex|claude):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||typeof id==='string'&&/^claude:workspace-[0-9a-f]{20}$/i.test(id);
function load(file,fallback){
 try{const item=fs.lstatSync(file);if(!item.isFile()||item.isSymbolicLink()||item.size>2*1024*1024)throw Error('Unsafe admission file');return JSON.parse(fs.readFileSync(file,'utf8'));}
 catch(e){if(e.code==='ENOENT')return fallback;throw e;}
}
function state(){
 let initial=load(seed,{}),saved=load(decisions,{}),a=new Set([...(initial.admitted||[]),...(saved.admitted||[])]);
 const i=new Set([...(initial.ignored||[]),...(saved.ignored||[])]);
 for(const x of a)i.delete(x);
 return {version:1,admitted:[...a],ignored:[...i]};
}
function readLinks(){const s=state();return (load(linksFile,{version:1,links:[]}).links||[]).filter(l=>valid(l?.root)&&valid(l?.target)&&l.root!==l.target&&s.admitted.includes(l.target)&&!s.admitted.includes(l.root)&&!s.ignored.includes(l.root));}
function catalog(){
 const result=spawnSync(process.execPath,[path.join(here,'index_reader.mjs'),'--pending-only'],{encoding:'utf8',timeout:15000,maxBuffer:2*1024*1024});
 if(result.status!==0)throw Error('Office metadata unavailable');
 const data=JSON.parse(result.stdout);if(data.codexStatus!=='ok')console.error('Codex index unavailable; Claude root discovery only');
 return data.offices;
}
function list(){
 const data={offices:catalog()};
 const s=state(), known=new Set([...s.admitted,...s.ignored,...readLinks().map(l=>l.root)]), seen=new Set(load(notified,{ids:[]}).ids||[]);
 return data.offices.filter(x=>valid(x.id)&&['Codex','Claude'].includes(x.provider)&&!x.archived&&!known.has(x.id)).map(x=>({id:x.id,title:x.title,provider:x.provider,updated:x.updated,notified:seen.has(x.id)}));
}
function save(file,obj){
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 if(!fs.lstatSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink())throw Error('Unsafe admission directory');
 const tmp=file+'.'+crypto.randomBytes(8).toString('hex')+'.tmp';
 try{fs.writeFileSync(tmp,JSON.stringify(obj),{mode:0o600,flag:'wx'});fs.renameSync(tmp,file);}finally{try{fs.unlinkSync(tmp)}catch{}}
}
try{
 const [cmd,id,answer]=process.argv.slice(2);
 if(cmd==='pending'){console.log(JSON.stringify(list()));}
 else if(cmd==='notify'||cmd==='decide'||cmd==='link'){
   if(!valid(id)||!list().some(x=>x.id===id))throw Error('Not an eligible pending root');
   if(cmd==='notify'){let seen=new Set(load(notified,{ids:[]}).ids||[]);seen.add(id);save(notified,{version:1,ids:[...seen]});console.log(JSON.stringify({id,notified:true}));}
   else if(cmd==='link'){
     const root=id,target=answer,s=state(),links=readLinks();
     if(!valid(target)||root===target||!s.admitted.includes(target)||s.ignored.includes(root)||s.admitted.includes(root)||links.some(l=>l.root===root)||!catalog().some(x=>x.id===target&&!x.archived))throw Error('Target must be an existing admitted, non-archived main room');
     links.push({root,target});save(linksFile,{version:1,links});
     console.log(JSON.stringify({id,decision:'linked',target}));
   }
   else {
     if(!['yes','no'].includes(answer))throw Error('Explicit yes/no is required');
     let s=state();if(s.admitted.includes(id)||s.ignored.includes(id))throw Error('Already decided');
     s[answer==='yes'?'admitted':'ignored'].push(id);save(decisions,s);
     console.log(JSON.stringify({id,decision:answer}));
   }
 }else throw Error('Usage: pending | notify MAIN_ROOT | decide MAIN_ROOT yes|no | link MAIN_ROOT TARGET_ROOT');
}catch(e){console.error(e.message);process.exitCode=1;}
