'use strict';
const BLOCKED=new Set(['Blocked','Waiting','Paused','Interrupted','Error']);
function attentionKeys(snapshot){
 if(!snapshot||snapshot.mode!=='live'||!Array.isArray(snapshot.projects))return new Map();
 const result=new Map();
 for(const p of snapshot.projects){
  for(const t of Array.isArray(p.tasks)?p.tasks:[]){
   if(typeof p.id!=='string'||typeof t.id!=='string')continue;
   if(t.state==='Needs attention'){
    const kind=t.reported==='Unconfirmed'?'unconfirmed':BLOCKED.has(t.reported)?'blocked':'decision';
    result.set(p.id+'|'+t.id, kind);
   }
  }
 }
 return result;
}
function newAttention(previous,current){
 const counts={blocked:0,unconfirmed:0,decision:0};
 for(const [key,kind] of current){if(!previous?.has(key)||previous.get(key)!==kind)counts[kind]++;}
 return counts;
}
function isTrustedUrl(value,origin){
 try{const u=new URL(value);return u.origin===origin&&u.protocol==='http:'&&u.hostname==='127.0.0.1';}catch{return false;}
}
function validServer(health,mode){
 return health?.product==='Ocean Control'&&/^0\.(?:8|9)(?:\.\d+)?$/.test(String(health.version))&&health.lifecycleV2===true&&health.mode===mode;
}
module.exports={attentionKeys,newAttention,isTrustedUrl,validServer};
