/*
 * Ocean Lovers Command Center - strictly local, read-only workspace metadata.
 * Each operation is scoped to an admitted root and a user-selected project folder.
 * Does not call providers, inspect chat transcripts, or write to project files.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {locations,codexDB,readOnlyRows,inside,samePath,localAbsolute,prohibited,gitExe,devNull,extraProjectRoots,workspaceKey} from './platform.mjs';

const BUILTIN_ROOTS=new Set();
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const MAX_ENTRIES=160, MAX_TEXT=24000;
const testHome=process.env.OCEAN_WORKSPACE_TEST_HOME;
const home=fs.realpathSync(testHome&&localAbsolute(testHome)?testHome:os.homedir());
const shared=process.platform==='darwin'&&!testHome?'/Users/Shared':null;const dirs=locations(home), additional=extraProjectRoots();
const display=(s,n=240)=>String(s??'').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,n);
const broad=new Set(['documents','desktop','downloads','music','movies','pictures','public','applications','sites']);
const privateRoots=new Set(['library','system','volumes','private','appdata','windows','program files','program files (x86)']);
const unpreviewableExt=/\.(?:png|jpe?g|gif|webp|tiff?|bmp|ico|heic|avif|pdf|zip|gz|bz2|xz|7z|rar|tar|mp[34]|mov|m4a|wav|aif[fc]?|ogg|flac|fbx|blend|unitypackage|dll|so|dylib|exe|app|a|o|bin|wasm|psd|ai|ttf|otf|woff2?|sqlite3?|db|bytes|dat|class|jar)$/i;
const privateName=/(?:^|[_. -])(?:passwords?|passwd|credentials?|secrets?|api[_-]?keys?|access[_-]?tokens?|refresh[_-]?tokens?|private[_-]?keys?)(?:[_. -]|$)|^(?:id_rsa|id_ed25519|id_dsa|id_ecdsa)(?:\..*)?$|\.(?:pem|key|p12|pfx|kdbx|jks|keystore|mobileprovision)$/i;
function safeRelative(s){
 if(typeof s!=='string'||!s||path.isAbsolute(s)||/^[A-Za-z]:/.test(s)||(process.platform==='win32'&&s.includes(':'))||/[\x00-\x1f\x7f]/.test(s))return false;
 const a=s.replace(/[\\/]$/,'').split(/[\\/]/);
 return a.every(x=>x&&x!=='.'&&x!=='..'&&!x.startsWith('.')&&!privateName.test(x));
}
function admitted(roomId){
 if(typeof roomId!=='string'||
 !(roomId.startsWith('codex:')&&UUID.test(roomId.slice(6))||
 roomId.startsWith('claude:')&&(UUID.test(roomId.slice(7))||/^workspace-[a-f0-9]{20}$/i.test(roomId.slice(7)))))return false;
 if(BUILTIN_ROOTS.has(roomId))return true;
 try{
  const p=path.join(process.env.OCEAN_CONTROL_REGISTRY_DIR||path.join(home,'AgentHQ','OfficeDirectory'),'admission.json'),s=fs.lstatSync(p);
  if(!s.isFile()||s.isSymbolicLink()||s.size>1024*1024)return false;
  const j=JSON.parse(fs.readFileSync(p,'utf8'));
  return j?.version===1&&Array.isArray(j.admitted)&&j.admitted.includes(roomId);
 }catch{return false;}
}
function requireRoom(roomId){if(!admitted(roomId))throw Error('This room is not an admitted main chat.');}
function checkWorkspace(input){
 if(typeof input!=='string'||!input.trim()||/[\x00-\x1f\x7f]/.test(input))throw Error('Choose an existing project folder.');
 const expanded=/^~[\\/]/.test(input)?path.join(home,input.slice(2)):input;
 if(!localAbsolute(expanded))throw Error('Choose a project folder using its full path.');
 const resolved=path.resolve(expanded), stat=fs.lstatSync(resolved);
 if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Choose a real project folder, not a symlink.');
 const real=fs.realpathSync(resolved);
 // No namespace escapes via intermediate directory symlinks.
 const base=inside(home,real)?home:shared&&inside(shared,real)?shared:additional.find(r=>samePath(real,r)||inside(r,real));
 if(!base||!(samePath(base,real)||inside(base,resolved))||!samePath(real,resolved)||prohibited(real))throw Error('Choose a specific non-private project folder in your home or a configured project root.');
 const parts=path.relative(base,real).split(path.sep).filter(Boolean);
 if(parts.some(x=>x.startsWith('.')||privateName.test(x))||privateRoots.has((parts[0]||'').toLowerCase())||(parts.length===1&&broad.has(parts[0].toLowerCase())))throw Error('Choose a specific non-private project folder, not a system or general folder.');
 return real;
}
// Never traverse a symlink, including intermediate directories. Missing tracked paths
// are permitted only for read-only deletion metadata or the selected deletion diff.
function checkSelected(root,rel,allowMissing=false){
 if(!safeRelative(rel))throw Error('Hidden, credential and non-project paths are not available.');
 rel=rel.replace(/[\\/]$/,'');
 let p=root; const parts=rel.split(/[\\/]/);
 for(let i=0;i<parts.length;i++){
  p=path.join(p,parts[i]);
  let s;try{s=fs.lstatSync(p);}catch(e){if(allowMissing&&e?.code==='ENOENT')return {full:path.join(root,rel),missing:true};throw e;}
  if(s.isSymbolicLink())throw Error('Symlink previews are disabled to protect workspace boundaries.');
  if(i<parts.length-1&&!s.isDirectory())throw Error('Invalid project path.');
 }
 if(!inside(root,fs.realpathSync(p)))throw Error('Path escapes the selected workspace.');
 return {full:p,stat:fs.lstatSync(p),missing:false};
}
function run(file,args,opts={}){
 const env={...process.env};
 if(file===gitExe){
  for(const k of Object.keys(env))if(k.startsWith('GIT_'))delete env[k];
  Object.assign(env,{GIT_OPTIONAL_LOCKS:'0',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:devNull,GIT_TERMINAL_PROMPT:'0'});
 }
 const p=spawnSync(file,args,{encoding:'utf8',timeout:opts.timeout||4500,maxBuffer:opts.maxBuffer||1024*1024,cwd:opts.cwd,env});
 if(!p.error&&p.status===0)return p.stdout||'';
 if(opts.optional)return null;
 throw Error(p.error?.code==='ETIMEDOUT'?'Workspace inspection timed out; choose a smaller workspace.':p.error?.code==='ENOBUFS'?'Workspace results exceed the preview limit.':'The local read-only inspection was unavailable.');
}
const gitBase=['--no-optional-locks','--literal-pathspecs','-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath='+devNull,'-c','submodule.recurse=false','-c','diff.ignoreSubmodules=all'];
function gitContext(root){
 const top=run(gitExe,[...gitBase,'rev-parse','--show-toplevel'],{cwd:root,optional:true,timeout:2500});
 if(!top)return null;
 let repo;try{repo=checkWorkspace(top.trim());}catch{return null;}
 if(!samePath(repo,root)&&!inside(repo,root))return null;
 const bare=run(gitExe,[...gitBase,'rev-parse','--is-bare-repository'],{cwd:root,optional:true});
 if(bare?.trim()!=='false')return null;
 // Disable every locally configured external clean/process filter before status/diff.
 // No shell, hooks, external diff, textconv or filesystem monitor is executed.
 const names=run(gitExe,[...gitBase,'config','--null','--name-only','--list'],{cwd:root,maxBuffer:65536,timeout:2500});
 const drivers=new Set(names.split('\0').map(x=>x.match(/^filter\.([^\x00-\x1f\x7f]+)\.(?:clean|process|required)$/i)?.[1]).filter(Boolean));
 const opts=[];
 for(const driver of drivers){opts.push('-c','filter.'+driver+'.clean=','-c','filter.'+driver+'.process=','-c','filter.'+driver+'.required=false');}
 return {root,repo,args:[...gitBase,...opts]};
}
function git(g,args,o={}){return run(gitExe,[...g.args,...args],{...o,cwd:g.root});}
function sqlite(db,sql){try{return readOnlyRows(db,sql,128*1024);}catch{return [];}}
function codexRoot(roomId){
 const id=roomId.slice(6);if(!UUID.test(id))return [];
 const db=codexDB(dirs.codexHome);
 const cols=new Set(sqlite(db,'PRAGMA table_info(threads)').map(x=>x.name));
 if(!cols.has('id')||!cols.has('cwd'))return [];
 const fields=['cwd',...['thread_source','agent_path','source','attached_thread_parent_id'].filter(x=>cols.has(x))];
 const [r]=sqlite(db,"SELECT "+fields.join(',')+" FROM threads WHERE id='"+id+"'");
 if(!r||r.attached_thread_parent_id||/^(subagent|guardian_review)$/i.test(r.thread_source||'')||r.agent_path&&r.agent_path!=='/root'||/"subagent"/i.test(r.source||''))return [];
 // A thread listed as a child in the local authoritative edge table is not a root.
 if(sqlite(db,"SELECT child_thread_id FROM thread_spawn_edges WHERE child_thread_id='"+id+"' LIMIT 1").length)return [];
 return typeof r.cwd==='string'?[r.cwd]:[];
}
function readSmallJSON(p,limit=2*1024*1024){
 try{const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>limit)return null;return JSON.parse(fs.readFileSync(p,'utf8'));}catch{return null;}
}
function claudeDesktopRoot(roomId){
 const result=new Set(), roots=dirs.desktop;
 function walk(dir,depth){
  if(depth>3)return;let items;try{if(fs.lstatSync(dir).isSymbolicLink())return;items=fs.readdirSync(dir,{withFileTypes:true});}catch{return;}
  for(const f of items){
   if(f.isSymbolicLink())continue;const p=path.join(dir,f.name);
   if(f.isDirectory()){walk(p,depth+1);continue;}
   if(!f.isFile()||!f.name.endsWith('.json'))continue;
   const j=readSmallJSON(p);if(j?.recordKind!=='ccd'||!j.sessionId)continue;
   const cwd=j.originCwd||j.cwd;
   if(typeof cwd!=='string'||prohibited(cwd))continue;
   // Must duplicate OfficeDirectory/index_reader.mjs's exact ID mapping.
   const key=workspaceKey(cwd);
   const id='claude:workspace-'+crypto.createHash('sha256').update(key).digest('hex').slice(0,20);
   if(id===roomId)result.add(cwd);
  }
 }
 for(const root of roots)walk(root,0);return [...result];
}
function claudeCliRoot(roomId){
 const id=roomId.slice(7);if(!UUID.test(id))return [];
 const root=path.join(dirs.claudeHome,'projects'),found=new Set();
 let entries;try{entries=fs.readdirSync(root,{withFileTypes:true});}catch{return [];}
 for(const d of entries){
  if(!d.isDirectory()||d.isSymbolicLink()||/private-tmp-claude-501-s-|scratch[-_]workspaces|scratch-20/i.test(d.name))continue;
  const dir=path.join(root,d.name);
  // Only test existence of this exact root session, never open any JSONL transcript.
  let s;try{s=fs.lstatSync(path.join(dir,id+'.jsonl'));}catch{continue;}
  if(!s.isFile()||s.isSymbolicLink())continue;
  const idx=readSmallJSON(path.join(dir,'sessions-index.json'));
  for(const row of Array.isArray(idx?.entries)?idx.entries:[]){
   if((row?.sessionId||row?.session_id)===id&&typeof row.projectPath==='string'&&!row.isSidechain)found.add(row.projectPath);
  }
  if(typeof idx?.originalPath==='string'&&Array.isArray(idx.entries)&&idx.entries.some(x=>(x?.sessionId||x?.session_id)===id&&!x.isSidechain))found.add(idx.originalPath);
 }
 return [...found];
}
function discover(roomId){
 const raw=roomId.startsWith('codex:')?codexRoot(roomId):roomId.startsWith('claude:workspace-')?claudeDesktopRoot(roomId):claudeCliRoot(roomId);
 const seen=new Set(),workspaces=[];
 for(const input of raw){
  try{const cwd=checkWorkspace(input);if(seen.has(cwd))continue;seen.add(cwd);
   const label=display(path.basename(cwd)+' / '+path.basename(path.dirname(cwd)),80);
   workspaces.push({path:cwd,label,isGit:!!gitContext(cwd)});
  }catch{}
 }
 return {version:1,roomId,workspaces:workspaces.sort((a,b)=>a.path.localeCompare(b.path)),error:workspaces.length?'':'No existing workspace was found in the local chat metadata. Select its exact project folder manually.'};
}
function relativeToSelection(g,fromRepo){
 if(typeof fromRepo!=='string'||path.isAbsolute(fromRepo))return null;
 const p=path.resolve(g.repo,fromRepo);
 if(!inside(g.root,p))return null;
 const rel=path.relative(g.root,p);return safeRelative(rel)?rel:null;
}
function statRecord(root,rel){
 try{const sel=checkSelected(root,rel,true);if(sel.missing)return {kind:'Deleted',updated:0};
  if(sel.stat.isDirectory())return {kind:'Directory',updated:Math.floor(sel.stat.mtimeMs)};
  if(!sel.stat.isFile())return null;
  return {kind:'File',updated:Math.floor(sel.stat.mtimeMs)};
 }catch{return null;}
}
function gitStatusLabel(x,y){
 if(x==='?'&&y==='?')return 'Untracked';
 if(x==='U'||y==='U'||x===y&&(x==='A'||x==='D'))return 'Conflict';
 if(x==='R'||y==='R')return 'Renamed';
 if(x==='D'||y==='D')return 'Deleted';
 if(x==='A'||y==='A')return 'Added';
 if(x==='C'||y==='C')return 'Copied';
 if(x===' '&&y==='M')return 'Modified';
 if(x!==' '&&y===' ')return 'Staged';
 if(x!==' '&&y!==' ')return 'Staged + modified';
 return 'Modified';
}
function readGitStats(g,files,cached){
 const args=['diff',...(cached?['--cached']:[]),'--numstat','-z','--no-ext-diff','--no-textconv','--no-renames','--ignore-submodules=all','--','.'];
 const text=git(g,args,{optional:true,maxBuffer:1024*1024,timeout:4500});if(text===null)return false;
 for(const row of text.split('\0')){
  if(!row)continue;const m=row.match(/^([^\t]+)\t([^\t]+)\t([\s\S]*)$/);if(!m)continue;
  const rel=relativeToSelection(g,m[3]),f=rel?files.get(rel):null;if(!f)continue;
  if(m[1]==='-'||m[2]==='-'){f.added=f.deleted=-1;f.binary=true;continue;}
  if(!f.binary){f.added=Math.max(0,f.added)+Number(m[1]||0);f.deleted=Math.max(0,f.deleted)+Number(m[2]||0);}
 }
 return true;
}
function status(roomId,input){
 const cwd=checkWorkspace(input),g=gitContext(cwd);let files=[],summary,branch='';
 if(g){
  branch=display(git(g,['symbolic-ref','--short','-q','HEAD'],{optional:true,maxBuffer:8192})?.trim()||'Detached HEAD',100);
  const raw=git(g,['status','--porcelain=v1','-z','--untracked-files=normal','--ignore-submodules=all','--','.'],{maxBuffer:2*1024*1024,timeout:6000});
  const paths=raw.split('\0');let map=new Map(),ignored=0,visible=0;
  for(let i=0;i<paths.length;i++){
   const line=paths[i];if(line.length<4||line[2]!==' ')continue;
   const x=line[0],y=line[1],renamed=x==='R'||x==='C'||y==='R'||y==='C';
   if(renamed)i++; // porcelain -z puts the old path in the next field; do not expose it
   const rel=relativeToSelection(g,line.slice(3).replace(/\/$/,''));if(!rel){ignored++;continue;}
   const st=statRecord(cwd,rel);if(!st){ignored++;continue;}
   visible++;if(map.size>=MAX_ENTRIES)continue;
   map.set(rel,{path:rel,status:gitStatusLabel(x,y),added:-1,deleted:-1,...st});
  }
  const unstaged=readGitStats(g,map,false),staged=readGitStats(g,map,true);
  files=[...map.values()].map(({binary,...f})=>f);
  summary=visible+' visible change(s) on '+branch;
  if(visible>MAX_ENTRIES)summary+='; first '+MAX_ENTRIES+' shown';
  if(ignored)summary+='; hidden/private/symlink paths omitted';
  if(!staged||!unstaged)summary+='; some line counts unavailable';
  if(!visible)summary+='; no visible working-tree changes';
 }else{
  let entries=fs.readdirSync(cwd,{withFileTypes:true}).filter(x=>safeRelative(x.name)&&!x.isSymbolicLink());
  entries.sort((a,b)=>(b.isDirectory()?1:0)-(a.isDirectory()?1:0)||a.name.localeCompare(b.name));let eligible=0;
  for(const item of entries){
   if(!item.isDirectory()&&!item.isFile())continue;
   const st=statRecord(cwd,item.name);if(!st)continue;
   eligible++;if(files.length<MAX_ENTRIES)files.push({path:item.name,status:'Present',added:-1,deleted:-1,...st});
  }
  summary='No Git worktree detected. '+eligible+' visible top-level item(s)'+(eligible>MAX_ENTRIES?'; first '+MAX_ENTRIES+' shown':'')+'.';
 }
 return {version:1,roomId,cwd,isGit:!!g,branch,files,summary,error:''};
}
function boundedText(s){
 // Defense in depth: do not display typical credentials or key blocks.
 if(/-----BEGIN (?:[A-Z ]*PRIVATE KEY|OPENSSH PRIVATE KEY)-----/i.test(s))throw Error('Private key material is not available in the studio preview.');
 if(/(?:sk-[a-zA-Z0-9_-]{16,}|gh[pousr]_[a-zA-Z0-9]{20,}|AKIA[A-Z0-9]{16}|Bearer\s+[A-Za-z0-9._-]{12,})/.test(s)||
 /(?:^|\n|\r)[+\- ]*[^\r\n]{0,80}(?:api[_ -]?key|password|passwd|private[_ -]?key|secret[_ -]?key|access[_ -]?token|refresh[_ -]?token)\s*["']?\s*[:=]\s*["']?[A-Za-z0-9_./+\-=]{12,}/i.test(s))
  throw Error('This preview appears to contain credentials. Open it in your editor instead.');
 // Keep tab and newline, suppress terminal control sequences.
 s=s.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'');
 return s.length>MAX_TEXT?s.slice(0,MAX_TEXT)+'\n[Preview truncated]':s;
}
function preview(roomId,input,rel){
 const cwd=checkWorkspace(input),sel=checkSelected(cwd,rel,true),g=gitContext(cwd);
 if(unpreviewableExt.test(rel)||!sel.missing&&!sel.stat.isFile())throw Error('Only local text-file previews are supported; binary files and folders are not opened.');
 let text='',kind='Text';
 if(g){
  const flags=['--no-ext-diff','--no-textconv','--no-renames','--ignore-submodules=all','--unified=3','--',rel];
  const cached=git(g,['diff','--cached',...flags],{timeout:5000,maxBuffer:128*1024});
  const working=git(g,['diff',...flags],{timeout:5000,maxBuffer:128*1024});
  if(/(?:Binary files .* differ|GIT binary patch)/.test(cached+working))throw Error('This file has binary changes; a text diff is unavailable.');
  if(cached||working){kind='Diff';text=(cached?'--- STAGED ---\n'+cached+'\n':'')+(working?'--- WORKING TREE ---\n'+working:'');}
 }
 if(!text){
  if(sel.missing)throw Error('The selected file is no longer present.');
  let fd;
  try{
   fd=fs.openSync(sel.full,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
   const st=fs.fstatSync(fd);
   if(!st.isFile()||st.ino!==sel.stat.ino||st.dev!==sel.stat.dev)throw Error('The file changed while opening; refresh the workspace.');
   let b=Buffer.alloc(Math.min(st.size,MAX_TEXT*2+4)),n=fs.readSync(fd,b,0,b.length,0);b=b.subarray(0,n);
   if(b.includes(0))throw Error('This appears to be a binary file; text preview unavailable.');
   // Decoder skips an incomplete multibyte character at the character-limit boundary.
   try{text=new TextDecoder('utf-8',{fatal:true}).decode(b,{stream:st.size>n});}catch{throw Error('Only UTF-8 text previews are supported.');}
   if(st.size>n)text+='\n[Preview truncated]';
  }finally{if(fd!==undefined)fs.closeSync(fd);}
 }
 return {version:1,roomId,cwd,path:rel,kind,text:boundedText(text),error:''};
}
function execute(op,roomId,input,rel){
 try{
  if(op==='identity'){if(typeof roomId!=='string'||! /^(?:codex:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|claude:(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|workspace-[0-9a-f]{20}))$/i.test(roomId))throw Error('Invalid root');return discover(roomId);}
  requireRoom(roomId);
  if(op==='discover')return discover(roomId);
  if(op==='status')return status(roomId,input);
  if(op==='preview')return preview(roomId,input,rel);
  throw Error('Unsupported workspace operation.');
 }catch(e){
  const safeError=typeof e?.message==='string'&&!e?.code?display(e.message,300):'The selected project or file is unavailable.';
  return {version:1,roomId:display(roomId),cwd:display(input,1024),path:display(rel,1024),kind:'',text:'',workspaces:[],files:[],isGit:false,branch:'',summary:'',error:safeError};
 }
}
const [op,roomId,cwd,rel]=process.argv.slice(2);
console.log(JSON.stringify(execute(op,roomId,cwd,rel)));
