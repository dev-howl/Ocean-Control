/*
 * Ocean Lovers studio directory: metadata-only, no network, no provider API calls.
 * Reads Codex's local title/index tables and Claude Code's top-level title events.
 * Does not load message records or update provider files.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {locations,codexDB,readOnlyRows,inside,prohibited,safeExistingFile,workspaceKey} from './platform.mjs';
const home=process.env.OCEAN_OFFICE_TEST_HOME || os.homedir();const dirs=locations(home);
const pendingOnly=process.argv.includes('--pending-only');
const cacheFile=pendingOnly?'':(process.argv[2]||'');
let codexStatus='unavailable';
const stop=new Set('a an the this that my our your i we you it to of in on for by and from is are as at with into using about through how what why when where who please help build make create fix add update implement improve change design write develop review investigate analyse analyze check test find setup set up new run get task project chat conversation session debug start continue finish support work code coding application app game system feature request'.split(' '));
function clean(x){return typeof x==='string'?x.replace(/[\u0000-\u001f]/g,' ').replace(/\s+/gu,' ').trim().slice(0,200):''}
function titleWord(title){
 const t=clean(title);let tokens=t.match(/[\p{L}\p{N}]+/gu)||[];
 if(tokens.length===1)return tokens[0].slice(0,28);
 let word=tokens.find(x=>x.length>1&&!stop.has(x.toLowerCase())&&!/^\d+$/.test(x))||tokens[0]||'Untitled';
 return word.charAt(0).toUpperCase()+word.slice(1,28);
}
function getCache(){if(!cacheFile)return {};try{
 let v=JSON.parse(fs.readFileSync(cacheFile,'utf8'));return v?.version===1&&v?.claude&&typeof v.claude==='object'?v.claude:{};
}catch{return {}}}
function saveCache(cache){if(!cacheFile)return;try{
 fs.mkdirSync(path.dirname(cacheFile),{recursive:true,mode:0o700});
 let tmp=cacheFile+'.tmp';fs.writeFileSync(tmp,JSON.stringify({version:1,claude:cache}),{mode:0o600});
 fs.renameSync(tmp,cacheFile);
}catch{/* metadata discovery still works without cache */}}
const offices=new Map();
const ownedCodex=new Set(),ownedClaude=new Set();
try{const owned=JSON.parse(fs.readFileSync(path.join(home,'AgentHQ','CommandCenter','owned_threads.json'),'utf8'));
 if(owned?.version===1){for(const x of owned.codex||[])ownedCodex.add(x);for(const x of owned.claude||[])ownedClaude.add(x);}
}catch{}
function put(provider,id,title,updated,archived=false,kind='chat'){
 if(!id||typeof id!=='string'||(provider==='Codex'&&ownedCodex.has(id))||(provider==='Claude'&&ownedClaude.has(id)))return;
 title=clean(title)||'Untitled';
 let key=provider.toLowerCase()+':'+id;
 offices.set(key,{id:key,provider,title,name:titleWord(title),updated:Math.floor(Number(updated)||0),archived:!!archived,kind,workers:[]});
}
function sqliteRows(db,sql){return readOnlyRows(db,sql);}
function codexDirectory(){
 let codexHome=dirs.codexHome,db=codexDB(codexHome),idx=path.join(codexHome,'session_index.jsonl');
 let index=new Map(),tableAvailable=false;
 try{
  for(const l of fs.readFileSync(idx,'utf8').split(/\r?\n/)){
   if(!l.trim())continue;try{const row=JSON.parse(l);if(typeof row.id==='string'&&typeof row.thread_name==='string'){let prev=index.get(row.id);if(!prev||String(row.updated_at||'')>=String(prev.updated_at||''))index.set(row.id,row);}}catch{}
  }
 }catch{}
 try{
  let columns=new Set(sqliteRows(db,'PRAGMA table_info(threads)').map(x=>x.name));
  if(!columns.has('id')||!columns.has('title'))throw new Error('missing metadata');
  let select=['id','title',columns.has('name')?'name':"'' AS name",columns.has('updated_at_ms')?'COALESCE(updated_at_ms, updated_at*1000) AS updated':'updated_at*1000 AS updated',columns.has('archived')?'archived':'0 AS archived'];
  let where=[];
  if(columns.has('thread_source'))where.push("(thread_source IS NULL OR thread_source NOT IN ('subagent','guardian_review'))");
  if(columns.has('agent_path'))where.push("(agent_path IS NULL OR agent_path='' OR agent_path='/root')");
  if(columns.has('attached_thread_parent_id'))where.push("attached_thread_parent_id IS NULL");
  try{const edges=new Set(sqliteRows(db,'PRAGMA table_info(thread_spawn_edges)').map(x=>x.name));if(edges.has('child_thread_id'))where.push("id NOT IN (SELECT child_thread_id FROM thread_spawn_edges WHERE child_thread_id IS NOT NULL)");}catch{}
  if(columns.has('source'))where.push("source NOT LIKE '%\"subagent\"%'");
  let rows=sqliteRows(db,'SELECT '+select.join(',')+' FROM threads'+(where.length?' WHERE '+where.join(' AND '):''));
  tableAvailable=true;codexStatus='ok';
  for(const r of rows){
   const ix=index.get(r.id),ixTime=Date.parse(ix?.updated_at||'')||0,dbTime=Number(r.updated)||0;
   // Authoritative, newer explicit rename records take precedence; preserve native name.
   let t=ix?.thread_name && ixTime>dbTime?ix.thread_name:(r.name||ix?.thread_name||r.title);
   put('Codex',r.id,t,Math.max(ixTime,dbTime),r.archived);
  }
 }catch{}
 // Session index fallback for installations where no SQLite state schema is present.
 // On modern Codex use the root-thread query only so internal subagents/guardians are not offices.
 // Unverified title-index entries can include child agents. Do not treat them as new roots on failure.
 if(!tableAvailable)codexStatus='unavailable';
}
// Only admitted Codex rooms get bounded lifecycle reads. Never output raw prompts,
 // response text, reasoning or tool parameters. Use event type and timestamp exclusively.
function admittedCodexIds(){
 let result=new Set();
 try{const a=JSON.parse(fs.readFileSync(path.join(process.env.OCEAN_CONTROL_REGISTRY_DIR||path.join(home,'AgentHQ','OfficeDirectory'),'admission.json'),'utf8'));
 for(const id of a.admitted||[])if(typeof id==='string'&&id.startsWith('codex:'))result.add(id);
 }catch{}
 try{
  const decisionPath=path.join(process.env.OCEAN_CONTROL_REGISTRY_DIR||path.join(home,'AgentHQ','OfficeDirectory'),'admission.json');const a=fs.existsSync(decisionPath)?JSON.parse(fs.readFileSync(decisionPath,'utf8')):{};
  const approved=new Set([...(a.admitted||[])]);
  const excluded=new Set(a.ignored||[]);
  const aliases=JSON.parse(fs.readFileSync(path.join(process.env.OCEAN_CONTROL_REGISTRY_DIR||path.join(home,'AgentHQ','OfficeDirectory'),'links.json'),'utf8'));
  if(aliases.version===1)for(const l of aliases.links||[])if(/^codex:[0-9a-f-]{36}$/i.test(l.root)&&approved.has(l.target)&&!approved.has(l.root)&&!excluded.has(l.root))result.add(l.root);
 }catch{}
 return result;
}
const admittedCodex=admittedCodexIds();
function codexLifecycle(filename){
  let fd;
  try{
   if(typeof filename!=='string')return null;
   const abs=path.resolve(filename),base=dirs.codexHome;
   if(!(safeExistingFile(abs,path.join(base,'sessions'))||safeExistingFile(abs,path.join(base,'archived_sessions'))))return null;
   const st=fs.lstatSync(abs);if(!st.isFile()||st.isSymbolicLink())return null;
   fd=fs.openSync(abs,'r');const n=Math.min(st.size,1024*1024),b=Buffer.alloc(n);const used=fs.readSync(fd,b,0,n,st.size-n);
   let recent=null;
   for(const line of b.subarray(0,used).toString('utf8').split(/\r?\n/)){
    if(!line.includes('"event_msg"')||!/(task_started|task_complete|turn_aborted|turn_started|turn_completed|task_aborted|turn_interrupted)/.test(line))continue;
    try{const row=JSON.parse(line),kind=row.payload?.type;if(row.type!=='event_msg'||!['task_started','task_complete','turn_aborted','turn_started','turn_completed','task_aborted','turn_interrupted'].includes(kind))continue;
     const at=Date.parse(row.timestamp||'')||0;if(at)recent={kind,at};
    }catch{}
   }
   if(!recent)return null;
   const status=/complete/.test(recent.kind)?'Completed':/abort|interrupt/.test(recent.kind)?'Interrupted':Date.now()-recent.at<300000?'Working':'Unconfirmed';
   return {status,updated:recent.at,source:'Codex recorded lifecycle event'};
  }catch{return null}finally{if(fd!==undefined)fs.closeSync(fd)}
}
// Link only authoritative Codex spawn edges / attached-parent metadata.
function codexChildren(){
 const db=codexDB(dirs.codexHome);
 try {
  const cols=new Set(sqliteRows(db,'PRAGMA table_info(threads)').map(x=>x.name));
  const all=sqliteRows(db,"SELECT id,title,"+(cols.has('agent_nickname')?"agent_nickname":"'' AS agent_nickname")+","+(cols.has('agent_role')?"agent_role":"'' AS agent_role")+","+(cols.has('thread_source')?"thread_source":"'' AS thread_source")+","+(cols.has('attached_thread_parent_id')?"attached_thread_parent_id":"NULL AS attached_thread_parent_id")+",updated_at*1000 AS updated,archived,rollout_path FROM threads");
  const byId=new Map(all.map(x=>[x.id,x]));
  for(const key of admittedCodex){const e=offices.get(key),row=byId.get(key.slice(6));if(e&&row){const life=codexLifecycle(row.rollout_path);if(life)Object.assign(e,life);e.detail=clean(row.title)}}
  let parents=new Map(all.filter(x=>x.attached_thread_parent_id).map(x=>[x.id,x.attached_thread_parent_id]));
  for(const e of sqliteRows(db,'SELECT parent_thread_id,child_thread_id,status FROM thread_spawn_edges'))parents.set(e.child_thread_id,e.parent_thread_id);
  for(const [child] of parents){
   let row=byId.get(child);if(!row||row.thread_source==='guardian_review')continue;
   let seen=new Set([child]),root=parents.get(child);
   while(root&&parents.has(root)&&!seen.has(root)){seen.add(root);root=parents.get(root)}
   let office=offices.get('codex:'+root);if(!office||seen.has(root))continue;
   // A parent relation is not proof of running state.
   offices.delete('codex:'+child);
   const life=admittedCodex.has(office.id)?codexLifecycle(row.rollout_path):null;
   office.workers.push({id:'codex:'+child,title:clean(row.title)||clean(row.agent_role)||'Linked task',name:clean(row.agent_nickname)||clean(row.agent_role)||'Subagent',roleHint:clean(row.agent_role),status:row.archived?'Archived':life?.status||'Linked',updated:life?.updated||Number(row.updated)||0,source:life?.source||'Codex spawn relationship'});
  }
 }catch{}
}
const desktopIds=new Set(),seenDesktopSessions=new Set();
function claudeDesktopGroups(){
 const roots=dirs.desktop;
 let groups=new Map();
 function walk(dir,depth){
  if(depth>3)return;let items=[];try{items=fs.readdirSync(dir,{withFileTypes:true})}catch{return}
  for(const f of items){if(f.isSymbolicLink())continue;const file=path.join(dir,f.name);
   if(f.isDirectory()){walk(file,depth+1);continue}
   if(!f.isFile()||!f.name.endsWith('.json'))continue;
   try{
    if(fs.statSync(file).size>2*1024*1024)continue;const j=JSON.parse(fs.readFileSync(file,'utf8'));
    if(!j||j.recordKind!=='ccd'||!j.sessionId||ownedClaude.has(j.sessionId)||ownedClaude.has(j.cliSessionId)||seenDesktopSessions.has(j.sessionId))continue;seenDesktopSessions.add(j.sessionId);
    if(j.cliSessionId)desktopIds.add(j.cliSessionId);
    // Exact recorded workspace key; do not merge two similarly-named folder copies or read scratch folders.
    let workspace=j.originCwd||j.cwd;
    if(typeof workspace!=='string'||prohibited(workspace))continue;
    workspace=workspaceKey(workspace);
    const updated=Number(j.lastActivityAt)||Date.parse(j.lastActivityAt||'')||0;
    const nativeTitle=clean(j.title)||'Untitled task';
    const detail=pendingOnly?'':clean(j.postTurnSummary?.status_detail);
    const category=pendingOnly?'':clean(j.postTurnSummary?.status_category);
    const generic=nativeTitle==='Local session (from a project)'||nativeTitle==='Untitled task';
    const title=generic&&detail?detail:nativeTitle;
    const status=j.isArchived?'Archived':j.interruptedAwaitingPerson?'Waiting':j.lastTurnCutShort?'Interrupted':category==='blocked'?'Blocked':category==='review_ready'?'Review ready':category==='completed'?'Completed':j.stoppedUntilPersonSends?'Paused':'Recorded';
    const record={id:'claude-desktop:'+j.sessionId,title,name:title,detail,status,updated,source:generic&&detail?'Claude Desktop post-turn summary':'Claude Desktop workspace metadata'};
    if(!groups.has(workspace))groups.set(workspace,[]);groups.get(workspace).push(record);
   }catch{}
  }
 }
 for(const root of roots)walk(root,0);
 const nameCounts=new Map();for(const workspace of groups.keys()){let name=path.basename(workspace);nameCounts.set(name,(nameCounts.get(name)||0)+1)}
 for(const [workspace,workers] of groups){
  let name=path.basename(workspace), title=name+(nameCounts.get(name)>1?' ('+path.basename(path.dirname(workspace))+')':'');
  let id='workspace-'+crypto.createHash('sha256').update(workspaceKey(workspace)).digest('hex').slice(0,20);
  put('Claude',id,title,Math.max(...workers.map(x=>x.updated)),false,'desktop-workspace');
  let office=offices.get('claude:'+id);office.workers=workers.sort((a,b)=>a.id.localeCompare(b.id));
 }
}
function claudeCLIChildren(projectDir,id,office){
 const dir=path.join(projectDir,id,'subagents');let entries=[];try{entries=fs.readdirSync(dir,{withFileTypes:true})}catch{return}
 for(const f of entries){if(!f.isFile()||f.isSymbolicLink()||!f.name.endsWith('.meta.json'))continue;
  try{
   const filename=path.join(dir,f.name);let st=fs.lstatSync(filename);if(st.size>131072)continue;
   const j=JSON.parse(fs.readFileSync(filename,'utf8'));
   if(!j||typeof j!=='object')continue;
   const title=clean(j.description)||clean(j.agentType)||'Subagent';
   office.workers.push({id:'claude:'+id+':'+f.name,title,name:clean(j.agentType)||'Subagent',status:j.finished===true?'Finished':'Recorded',updated:st.mtimeMs,source:'Claude Code subagent metadata'});
  }catch{}
 }
}
const metadataPrefix=/^\{\s*"type"\s*:\s*"(ai-title|custom-title|summary)"/;
function applyTitleLine(line,rec){
 if(!metadataPrefix.test(line))return;
 try{const row=JSON.parse(line);
  if(row.type==='custom-title'&&typeof row.customTitle==='string')rec.custom=clean(row.customTitle);
  else if(row.type==='ai-title'&&typeof row.aiTitle==='string')rec.ai=clean(row.aiTitle);
  else if(row.type==='summary'&&typeof row.summary==='string')rec.ai=clean(row.summary);
 }catch{}
}
function scanFullTitleEvents(filename,rec){let fd;try{fd=fs.openSync(filename,'r');const size=fs.fstatSync(fd).size,n=Math.min(size,2*1024*1024);for(const at of new Set([0,Math.max(0,size-n)])){const bytes=Buffer.alloc(n);const count=fs.readSync(fd,bytes,0,n,at);for(const line of bytes.subarray(0,count).toString('utf8').split(/\r?\n/))applyTitleLine(line,rec);}}catch{}finally{if(fd!==undefined)fs.closeSync(fd);}}
function scanNewTitleEvents(filename,start,size,rec){
 let fd;
 try{
  // Metadata events appended at rename time. Bound work; for an unusually large append rescan matching records.
  if(size-start>4*1024*1024){scanFullTitleEvents(filename,rec);return}
  fd=fs.openSync(filename,'r');let n=size-start+1;if(n<=0)return;
  let b=Buffer.alloc(n),at=Math.max(0,start-1),used=fs.readSync(fd,b,0,n,at);
  let lines=b.subarray(0,used).toString('utf8').split(/\r?\n/);for(const line of lines)applyTitleLine(line,rec);
 }catch{}finally{if(fd!==undefined)fs.closeSync(fd)}
}
// Old Claude sessions may have no native title event. Derive a non-sensitive
// office label from the encoded project folder rather than reading a prompt.
function projectLabel(project){
 const name=String(project||'');
 if(name.toLowerCase().includes('scratch-workspaces'))return 'Workspace';
 const words=name.split(/[-_]+/u).filter(Boolean);
 const base=path.basename(home).toLowerCase();
 const generic=new Set(['users','shared','desktop','documents','downloads','library','application','support','claude','projects','project','workspace','workspaces',base]);
 const useful=words.filter(w=>!generic.has(w.toLowerCase())&&!/^[a-f0-9]{6,}$/i.test(w)&&!/^\d+$/.test(w));
 return useful.length?useful[useful.length-1]:'Untitled';
}
function claudeDirectory(){
 let root=path.join(dirs.claudeHome,'projects'),cache=getCache(),next={};
 let projects=[];try{projects=fs.readdirSync(root,{withFileTypes:true})}catch{}
 for(const project of projects){
  if(!project.isDirectory()||project.isSymbolicLink()||project.name.includes('private-tmp-claude-501-s-'))continue;
  const dir=path.join(root,project.name);let files=[];try{files=fs.readdirSync(dir,{withFileTypes:true})}catch{continue}
  for(const f of files){
   // Restrict to root session UUID JSONL files, never subagents or linked storage.
   if(!f.isFile()||f.isSymbolicLink()||!/^[a-f0-9-]{36}\.jsonl$/i.test(f.name))continue;
   const file=path.join(dir,f.name);let st;try{st=fs.lstatSync(file)}catch{continue}
   if(!st.isFile()||st.isSymbolicLink())continue;
   let id=f.name.slice(0,-6);if(desktopIds.has(id)||ownedClaude.has(id))continue;let old=cache[id],rec=old&&old.file===file?{...old}:{file,custom:'',ai:'',size:0,mtime:0};
   if(!old||rec.file!==file||st.size<rec.size||st.ino!==rec.inode){
    rec={file,custom:'',ai:'',size:0,mtime:0};scanFullTitleEvents(file,rec);
   }else if(st.mtimeMs!==rec.mtime||st.size!==rec.size){
    if(st.size>rec.size)scanNewTitleEvents(file,rec.size,st.size,rec);
    else {rec.custom='';rec.ai='';scanFullTitleEvents(file,rec)}
   }
   rec.size=st.size;rec.mtime=st.mtimeMs;rec.inode=st.ino;next[id]=rec;
   const nativeTitle=rec.custom||rec.ai;put('Claude',id,nativeTitle||projectLabel(project.name),st.mtimeMs,false,nativeTitle?'chat':'project-fallback');
   if(!pendingOnly)claudeCLIChildren(dir,id,offices.get('claude:'+id));
  }
 }
 saveCache(next);
}
codexDirectory();
if(!pendingOnly)codexChildren();
claudeDesktopGroups();claudeDirectory();
const rows=[...offices.values()].sort((a,b)=>b.updated-a.updated||a.id.localeCompare(b.id));
console.log(JSON.stringify({version:1,offices:pendingOnly?rows.map(({id,provider,title,updated,archived,kind})=>({id,provider,title,updated,archived,kind})):rows,generated:Date.now(),codexStatus}));
