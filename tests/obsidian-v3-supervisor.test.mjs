import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {makeBoundaryClaims,makeBoundarySupervisor} from '../council/obsidian-v3-supervisor.mjs';
import {REVISION} from '../council/obsidian-v3-demo-guard.mjs';
const edge=1797810600000, now=edge+3000, selection={key:'D'.repeat(43),accountId:'77',kind:'demo',owned:true};
const proof={revision:REVISION,kind:'demo',key:selection.key,accountId:'77',at:now-4000,
 fullProtectedDemoFill:true,exactBrokerReconciliation:true,verifiedMarkets:{gold:true,nasdaq:true}};
function db(sqlite){return {prepare(sql){const s=sqlite.prepare(sql);const run=(...x)=>({meta:{changes:s.run(...x).changes}});
 return {run,bind:(...x)=>({run:()=>run(...x)})};}};}
test('shadow can never submit, and restart or duplicated alarms never repeat a boundary',async t=>{
 const mem=new DatabaseSync(':memory:');t.after(()=>mem.close());
 let calls=0;
 const inputs={clock:()=>now,readConfig:()=>({revision:REVISION,mode:'shadow'}),
   shadow:()=>{calls++;return {state:'candidate',signal:{market:'xau'}};},
   run:()=>assert.fail('shadow can never dispatch')};
 const cycle=makeBoundarySupervisor({...inputs,claim:await makeBoundaryClaims(db(mem))});
 assert.deepEqual(await cycle({scheduledAt:edge}),{state:'shadow-signal',market:'xau',ordersSent:0});
 const restart=makeBoundarySupervisor({...inputs,claim:await makeBoundaryClaims(db(mem))});
 assert.equal((await restart({scheduledAt:edge})).reason,'boundary-already-claimed');
 assert.equal((await cycle({scheduledAt:edge-300000})).reason,'missed-opening-window');
 assert.equal(calls,1);
});
test('demo needs fresh proof for its exact demo account; no live or unverified fallback',async()=>{
 for(const o of [{selection:{...selection,kind:'live'},canary:proof},{selection,canary:{...proof,accountId:'78'}},
   {selection,canary:{...proof,at:now-86400001}},{selection,canary:{...proof,fullProtectedDemoFill:false}}]){
   const cycle=makeBoundarySupervisor({clock:()=>now,readConfig:()=>({revision:REVISION,mode:'demo',...o}),
     claim:()=>assert.fail(),shadow:()=>assert.fail(),run:()=>assert.fail()});
   assert.equal((await cycle({scheduledAt:edge})).reason,'demo-canary-not-verified');
 }
 let seen;
 const cycle=makeBoundarySupervisor({clock:()=>now,readConfig:()=>({revision:REVISION,mode:'demo',selection,canary:proof}),
   claim:()=>true,shadow:()=>assert.fail(),run:s=>{seen=s;return {state:'no-signal'};}});
 assert.equal((await cycle({scheduledAt:edge})).state,'no-signal');assert.deepEqual(seen,selection);
});
test('storage failure and a control read that overruns the opening window cannot dispatch',async()=>{
 let clock=now;
 const cycle=makeBoundarySupervisor({clock:()=>clock,readConfig:()=>({revision:REVISION,mode:'demo',selection,canary:proof}),
   claim:()=>{clock=edge+10001;return true;},shadow:()=>assert.fail(),run:()=>assert.fail()});
 assert.equal((await cycle({scheduledAt:edge})).reason,'missed-opening-window');
});
