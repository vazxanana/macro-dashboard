import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoEntryAdmission} from '../council/obsidian-v3-demo-admission.mjs';
import {DEMO_HOST} from '../council/obsidian-v3-demo-guard.mjs';
import {WIRE} from '../council/obsidian-v3-demo-broker.mjs';
const now=1_798_000_100_000, selection={accountId:'123',key:'a'.repeat(43),kind:'demo',owned:true};
const payload={ctidTraderAccountId:123};
function fixture({admitted=true,current=true,onSecondCheck=true,expire=false}={}){
  let at=now,checks=0,claims=0;
  const sent=[];
  const attach=makeDemoEntryAdmission({clock:()=>at,readEpoch:()=>8,createAttempt:()=>'private-attempt-0123456',
    fence:{claim:(a,m,e)=>{claims++;assert.equal(a,selection);assert.equal(m,'v3');assert.equal(e,8);return admitted;},
      mayDispatch:()=>{if(expire)at+=2000;return current;}}});
  const wire=attach({selection,expiresAt:now+7000,stillAllowed:()=>++checks===1||onSecondCheck,
    wire:{host:DEMO_HOST,ready:true,send:(n,p)=>{sent.push([n,p]);return {ok:true};}}});
  return {wire,sent,claims:()=>claims};
}
test('allows one synthetic attempt and account-bound reconciliation, never repeat submission',async()=>{
  const f=fixture();
  await f.wire.send(WIRE.newOrder,payload);
  await f.wire.send(WIRE.reconcile,payload);
  await assert.rejects(f.wire.send(WIRE.newOrder,payload));
  await assert.rejects(f.wire.send(WIRE.reconcile,{ctidTraderAccountId:999}));
  assert.deepEqual(f.sent.map(x=>x[0]),[WIRE.newOrder,WIRE.reconcile]);
});
test('drain, lost claim, revoked control and deadline never reach the mock order wire',async()=>{
  for(const opts of [{admitted:false},{current:false},{onSecondCheck:false},{expire:true}]){
    const f=fixture(opts);
    await assert.rejects(f.wire.send(WIRE.newOrder,payload));
    assert.equal(f.claims(),1);
    assert.deepEqual(f.sent,[]);
  }
});
