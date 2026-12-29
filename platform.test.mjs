// Cross-platform synthetic fixture: no actual provider account, files, tokens or calls.
import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {DatabaseSync} from 'node:sqlite';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
import {inside,pathKey,samePath,localAbsolute,locations,readOnlyRows,gitExe,devNull,workspaceKey} from './adapters/platform.mjs';import {resolveGroups} from './project_identity.mjs';
const exec=promisify(execFile), app=path.dirname(fileURLToPath(import.meta.url));
assert(inside('C:\\Users\\Example','c:/users/example/Projects/Test','win32'));assert(!inside('C:\\Users\\Example','C:\\Users\\ExampleElse\\Project','win32'));assert(!inside('C:\\Users\\Example','D:\\Project','win32'));assert(!inside('C:\\Users\\Example','C:\\Users\\Example\\..\\Protected','win32'));assert(samePath('D:\\Games\\Test','d:/games/test','win32'));assert(!localAbsolute('\\\\server\\share\\game','win32'));assert(!localAbsolute('C:relative','win32'));assert(localAbsolute('D:\\My Games\\Demo','win32'));
const win=locations('C:\\Users\\Fixture',{APPDATA:'C:\\Users\\Fixture\\AppData\\Roaming',LOCALAPPDATA:'C:\\Users\\Fixture\\AppData\\Local'},'win32');assert.equal(win.codexHome,'C:\\Users\\Fixture\\.codex');assert.equal(win.claudeHome,'C:\\Users\\Fixture\\.claude');assert(win.desktop.includes('C:\\Users\\Fixture\\AppData\\Roaming\\Claude\\claude-code-sessions'));assert.equal(locations('C:\\Users\\Fixture',{CODEX_HOME:'D:\\AI\\Codex'},'win32').codexHome,'D:\\AI\\Codex');
const root=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'ocean-portable-test-'))), project=path.join(root,'Projects','Fixture Game'), codex=path.join(root,'.codex'), claude=path.join(root,'.claude'), desktop=path.join(root,'ClaudeDesktop'),reg=path.join(root,'registry');for(const d of [project,path.join(codex,'sessions'),path.join(claude,'projects','fixture'),desktop,reg])await fs.mkdir(d,{recursive:true});await fs.writeFile(path.join(project,'package.json'),'{}');await fs.writeFile(path.join(project,'README.txt'),'fixture');let git=false;try{await exec(gitExe,['init',project]);git=true;}catch{}
const rootId='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', childId='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', guardianId='cccccccc-cccc-cccc-cccc-cccccccccccc', cliId='dddddddd-dddd-dddd-dddd-dddddddddddd';const mainRoll=path.join(codex,'sessions','main.jsonl'),childRoll=path.join(codex,'sessions','child.jsonl');
const now=new Date().toISOString();await fs.writeFile(mainRoll,JSON.stringify({type:'event_msg',timestamp:now,payload:{type:'task_started'}})+'\n'+JSON.stringify({type:'response_item',payload:{text:'PRIVATE_MASTER_FIXTURE_DO_NOT_EMIT'}})+'\n');await fs.writeFile(childRoll,JSON.stringify({type:'event_msg',timestamp:now,payload:{type:'task_complete'}})+'\n');
const dbpath=path.join(codex,'state_5.sqlite'),db=new DatabaseSync(dbpath);db.exec('CREATE TABLE threads(id TEXT PRIMARY KEY,title TEXT,name TEXT,updated_at INTEGER,updated_at_ms INTEGER,archived INTEGER,thread_source TEXT,agent_path TEXT,attached_thread_parent_id TEXT,source TEXT,agent_nickname TEXT,agent_role TEXT,rollout_path TEXT,cwd TEXT); CREATE TABLE thread_spawn_edges(parent_thread_id TEXT,child_thread_id TEXT,status TEXT);');const insert=db.prepare('INSERT INTO threads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
const row=(id,title,source,agentPath,parent,roll)=>[id,title,'',Math.floor(Date.now()/1000),Date.now(),0,source,agentPath,parent,'cli','','',roll,project];insert.run(...row(rootId,'Fixture Codex project','user','/root',null,mainRoll));insert.run(...row(childId,'Fixture subagent','subagent','/root/child',rootId,childRoll));insert.run(...row(guardianId,'Fixture guardian','guardian_review','/root/guardian',rootId,childRoll));db.prepare('INSERT INTO thread_spawn_edges VALUES(?,?,?)').run(rootId,childId,'completed');db.close();assert.equal(readOnlyRows(dbpath,'SELECT count(*) AS n FROM threads')[0].n,3);assert.throws(()=>readOnlyRows(dbpath,'DELETE FROM threads'));
await fs.writeFile(path.join(desktop,'sample.json'),JSON.stringify({recordKind:'ccd',sessionId:'fixture-desktop',originCwd:project,title:'Fixture Claude work',lastActivityAt:Date.now(),postTurnSummary:{status_category:'review_ready',status_detail:'Fixture review'}}));const cliDir=path.join(claude,'projects','fixture');await fs.writeFile(path.join(cliDir,cliId+'.jsonl'),JSON.stringify({type:'custom-title',customTitle:'Fixture CLI title'})+'\n'+JSON.stringify({type:'user',text:'PRIVATE_CLAUDE_FIXTURE_DO_NOT_EMIT'})+'\n');await fs.writeFile(path.join(cliDir,'sessions-index.json'),JSON.stringify({originalPath:project,entries:[{sessionId:cliId,projectPath:project,isSidechain:false}]}));await fs.mkdir(path.join(cliDir,cliId,'subagents'),{recursive:true});await fs.writeFile(path.join(cliDir,cliId,'subagents','agent-fixture.meta.json'),JSON.stringify({agentType:'research',description:'Fixture research',finished:true}));
const env={...process.env,APPDATA:path.join(root,'AppData','Roaming'),LOCALAPPDATA:path.join(root,'AppData','Local'),OCEAN_OFFICE_TEST_HOME:root,OCEAN_WORKSPACE_TEST_HOME:root,OCEAN_CONTROL_REGISTRY_DIR:reg,OCEAN_CODEX_HOME:codex,OCEAN_CLAUDE_HOME:claude,OCEAN_CLAUDE_DESKTOP_DIR:desktop,OCEAN_PROJECT_ROOTS:JSON.stringify([])};const call=async(script,args=[])=>{const r=await exec(process.execPath,[path.join(app,'adapters',script),...args],{env,timeout:30000,maxBuffer:2*1024*1024});assert(!r.stdout.includes('DO_NOT_EMIT'));return JSON.parse(r.stdout);};
let index=await call('index_reader.mjs',['--pending-only']);
assert.equal(index.codexStatus,'ok');
const codexRoot='codex:'+rootId,claudeRoot=index.offices.find(o=>o.kind==='desktop-workspace')?.id,claudeCli='claude:'+cliId;
assert(index.offices.some(o=>o.id===codexRoot));
assert(!index.offices.some(o=>o.id==='codex:'+childId||o.id==='codex:'+guardianId));
assert(claudeRoot);
assert(index.offices.some(o=>o.id===claudeCli&&o.title==='Fixture CLI title'));
const pending=await call('admission_tool.mjs',['pending']);
assert(pending.some(o=>o.id===codexRoot));
await call('admission_tool.mjs',['decide',codexRoot,'yes']);
await call('admission_tool.mjs',['link',claudeRoot,codexRoot]);
index=await call('index_reader.mjs',[path.join(root,'cache.json')]);
let co=index.offices.find(o=>o.id===codexRoot);
assert.equal(co.status,'Working');
assert(co.workers.some(w=>w.id==='codex:'+childId&&w.status==='Completed'));
assert(!co.workers.some(w=>w.id==='codex:'+guardianId));
assert(index.offices.find(o=>o.id===claudeCli).workers.some(w=>w.status==='Finished'));
const discovered=await call('workspace_reader.mjs',['discover',codexRoot]);
assert.equal(discovered.workspaces.length,1);
assert(samePath(discovered.workspaces[0].path,project));
const ci=await call('identity_reader.mjs',['identity',claudeRoot]);
assert(ci.workspaces.some(w=>samePath(w.path,project)));
const cl=await call('identity_reader.mjs',['identity',claudeCli]);
assert(cl.workspaces.some(w=>samePath(w.path,project)));
const stat=await call('workspace_reader.mjs',['status',codexRoot,project]);
assert(!stat.error,stat.error);
let gitRoot='';
try{gitRoot=(await exec(gitExe,['rev-parse','--show-toplevel'],{cwd:project})).stdout.trim();}catch(e){gitRoot=e.message;}
let gitProbes={};
if(stat.isGit!==git&&process.platform==='win32'){
 const cleanEnv={...env};
 for(const name of Object.keys(cleanEnv))if(name.startsWith('GIT_'))delete cleanEnv[name];
 Object.assign(cleanEnv,{GIT_OPTIONAL_LOCKS:'0',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:devNull,GIT_TERMINAL_PROMPT:'0'});
 const gitBase=['--no-optional-locks','--literal-pathspecs','-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath='+devNull,'-c','submodule.recurse=false','-c','diff.ignoreSubmodules=all'];
 for(const [name,args] of [['top',[...gitBase,'rev-parse','--show-toplevel']],['bare',[...gitBase,'rev-parse','--is-bare-repository']],['config',[...gitBase,'config','--null','--name-only','--list']]]){
  try{gitProbes[name]=(await exec(gitExe,args,{cwd:project,env:cleanEnv})).stdout;}catch(e){gitProbes[name]=e.stderr||e.message;}
 }
}
assert.equal(stat.isGit,git,JSON.stringify({git,stat,project,root,gitRoot,gitProbes}));
const denied=await call('workspace_reader.mjs',['status',codexRoot,root]);
assert(denied.error);
const lifecycle=await call('matched_codex_lifecycle.mjs',[codexRoot,'codex:'+childId]);
assert.equal(lifecycle[codexRoot].status,'Working');
assert.equal(lifecycle['codex:'+childId].status,'Completed');
const key=pathKey(project), ids=new Map([[codexRoot,{keys:['folder:'+key]}],[claudeRoot,{keys:['folder:'+key]}]]);assert.equal(resolveGroups([codexRoot],[],[claudeRoot],ids).groups.get(codexRoot).length,2);
console.log(`PASS ${process.platform}: Windows path rules including case and UNC denial, native SQLite read-only, real fixture Codex/Claude desktop and CLI metadata, guardian exclusion, private payload omission, explicit admission/linking, exact workspace match, ${git?'Git':'plain folder'} audit, protected path denial and real fixture lifecycle`);
