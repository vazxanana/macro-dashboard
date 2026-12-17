'use strict';
// Share in-process ledger locks across native drafts, code drafts and review.
// This is not a distributed lock across Worker isolates.
const storage=require('./_academy-store.js');
const locks=new Map();
function testerStore(env,deps={}){
 return deps.draftStore||storage.make(storage.blobBackend(env,{root:env.VERCEL_ENV&&env.VERCEL_ENV!=='production'?'tester-ai-preview/':'tester-ai/'}),locks);
}
module.exports={testerStore};
