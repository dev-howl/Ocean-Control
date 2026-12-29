// Read only approved/linked/strong-match roots and scanner-validated children.
import path from 'node:path';import os from 'node:os';
import {locations,codexDB,readOnlyRows,safeExistingFile} from './platform.mjs';
import {readLifecycle,validCodexId} from './codex_lifecycle.mjs';
const ids=[...new Set(process.argv.slice(2).filter(validCodexId))].slice(0,200),base=locations(os.homedir()).codexHome,db=codexDB(base),result={};
if(ids.length)try{
 const cols=new Set(readOnlyRows(db,'PRAGMA table_info(threads)',512*1024).map(x=>x.name));
 const rows=readOnlyRows(db,`SELECT id,rollout_path,${cols.has('thread_source')?'thread_source':"'' AS thread_source"},${cols.has('archived')?'archived':'0 AS archived'} FROM threads WHERE id IN (${ids.map(x=>"'"+x.slice(6)+"'").join(',')})`,512*1024);
 for(const t of rows){if(t.thread_source==='guardian_review'||t.archived||typeof t.rollout_path!=='string')continue;
  const f=path.resolve(t.rollout_path);if(!(safeExistingFile(f,path.join(base,'sessions'))||safeExistingFile(f,path.join(base,'archived_sessions'))))continue;
  const state=readLifecycle(f);if(state)result['codex:'+t.id]=state;
 }
}catch{}
console.log(JSON.stringify(result));
