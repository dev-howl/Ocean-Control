// Only bounded, positive provider event evidence may establish a live state.
// Never retain or return prompts, message content, reasoning or tool parameters.
import fs from 'node:fs';
const starts=new Set(['task_started','turn_started']);
const complete=new Set(['task_complete','task_completed','turn_complete','turn_completed']);
const interrupted=new Set(['turn_aborted','task_aborted','turn_interrupted','task_interrupted']);
const toolResponses=new Set(['function_call','function_call_output','custom_tool_call','custom_tool_call_output','web_search_call','computer_call','computer_call_output','code_interpreter_call','mcp_call','mcp_call_output']);
const toolEvents=new Set(['exec_command_begin','exec_command_end','patch_apply_begin','patch_apply_end','web_search_begin','web_search_end','mcp_tool_call_begin','mcp_tool_call_end']);
const pattern=/"(?:event_msg|response_item)"|"(?:task_started|task_complete|turn_started|turn_completed)"/;
export const validCodexId=x=>typeof x==='string'&&/^codex:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
export function collectGroupedCodexIds(groups,byId){
 const result=new Set();
 for(const group of groups.values())for(const source of group){
  if(!validCodexId(source.id))continue;
  const rec=byId.get(source.id);if(!rec||rec.archived)continue;
  result.add(source.id);
  for(const w of rec.workers||[])if(validCodexId(w.id)&&!w.archived&&w.status!=='Archived')result.add(w.id);
 }
 return [...result];
}
export function eventMeta(line){
 if(typeof line!=='string'||!pattern.test(line))return null;
 try{const row=JSON.parse(line),kind=row.payload?.type,at=Date.parse(row.timestamp||'');
  if(!Number.isFinite(at))return null;
  if(row.type==='event_msg'){
   if(starts.has(kind))return{kind:'start',at};
   if(complete.has(kind))return{kind:'complete',at};
   if(interrupted.has(kind))return{kind:'interrupt',at};
   if(toolEvents.has(kind))return{kind:'activity',at};
  }
  if(row.type==='response_item'&&toolResponses.has(kind))return{kind:'activity',at};
 }catch{}
 return null;
}
export function deriveLifecycle(meta,now=Date.now(),freshMs=300000){
 let last=null;
 for(const e of meta){
  if(!e||!Number.isFinite(e.at)||e.at>now||!['start','complete','interrupt','activity'].includes(e.kind))continue;
  if(last&&e.at<last.at)continue;
  // An actual tool call/resolution is positive work evidence, even when the
  // start is outside the tail. Token counts, user text and mtime alone are not.
  last=e;
 }
 if(!last)return null;
 const terminal=last.kind==='complete'||last.kind==='interrupt';
 return{status:last.kind==='complete'?'Completed':last.kind==='interrupt'?'Interrupted':now-last.at<freshMs?'Working':'Unconfirmed',
  updated:last.at,source:terminal||last.kind==='start'?'Codex recorded lifecycle event':'Codex recorded tool activity'};
}
export function readLifecycle(filename,now=Date.now(),maxBytes=4*1024*1024){
 let fd;
 try{const st=fs.lstatSync(filename);if(!st.isFile()||st.isSymbolicLink())return null;
  const n=Math.min(st.size,maxBytes);fd=fs.openSync(filename,'r');const b=Buffer.alloc(n);const count=fs.readSync(fd,b,0,n,st.size-n);
  let lines=b.subarray(0,count).toString('utf8').split(/\r?\n/);if(n<st.size)lines=lines.slice(1);
  return deriveLifecycle(lines.map(eventMeta),now);
 }catch{return null;}finally{if(fd!==undefined)fs.closeSync(fd);}
}
