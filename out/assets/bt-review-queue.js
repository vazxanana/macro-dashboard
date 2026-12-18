'use strict';
(function(root){
 function reviewQueue(closed,open){
  const active=new Set(open.map(r=>r.id));
  const groups=new Map();
  for(const record of closed){
   if(!Number.isSafeInteger(record.id)||!Number.isFinite(record.closedAt)||active.has(record.id))continue;
   if(!groups.has(record.id))groups.set(record.id,[]);
   groups.get(record.id).push(record);
  }
  let pending=0,next=null,nextClose=Infinity;
  for(const [id,records] of groups){
   if(records.every(r=>r.reviewed===true||(Array.isArray(r.mistakes)&&r.mistakes.length)))continue;
   pending++;
   const closedAt=records.reduce((at,r)=>Math.max(at,r.closedAt),-Infinity);
   if(closedAt<nextClose||(closedAt===nextClose&&id<next?.id)){
    nextClose=closedAt;
    next=records.find(r=>Array.isArray(r.mistakes)&&r.mistakes.length)||records.at(-1);
   }
  }
  return {total:groups.size,pending,next};
 }
 const api={reviewQueue};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BT_REVIEW_QUEUE=api;
})(globalThis);
