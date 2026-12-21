import test from 'node:test';
import assert from 'node:assert/strict';
import {checkProtectedDemoProof} from '../council/obsidian-v3-protected-proof.mjs';
import {DEMO_HOST,REVISION} from '../council/obsidian-v3-demo-guard.mjs';
const now=1797876000000;
const selection={kind:'demo',owned:true,key:'a'.repeat(43),accountId:'123'};
function receipt(market){
  const n=market==='xau'?1:2,side=n===1?'buy':'sell',sign=n===1?1:-1;
  return {market,key:selection.key,verifiedAt:now-n*1000,
    order:{id:'ticket-'+n,accountId:'123',revision:REVISION,symbolId:n,side,volume:10,entryReference:1000,lossTicks:40,profitTicks:120,reconciledAt:now-3000},
    fill:{host:DEMO_HOST,accountId:'123',symbolId:n,side,filledVolume:10,positionId:String(10+n),fill:1001,
      stop:1001-sign*40,target:1001+sign*120,reconciled:true}};
}
const contracts=Object.fromEntries(['xau','nas100'].map((m,i)=>[m,{
  accountId:'123',symbolId:i+1,contractVerified:true,marketRangeVerified:true}]));
const run=(a=receipt('xau'),b=receipt('nas100'),picked=selection)=>checkProtectedDemoProof({selection:picked,receipts:[a,b],contracts,now});
test('requires both protected fills and uses the older proof expiry',()=>{
  const result=run();
  assert.equal(result.state,'verified');
  assert.equal(result.proof.at,now-2000);
  assert.deepEqual(result.proof.verifiedMarkets,{gold:true,nasdaq:true});
});
test('rejects live, stale receipts, duplicate markets and different accounts',()=>{
  const x=receipt('xau'),n=receipt('nas100');
  assert.equal(run(x,n,{...selection,kind:'live'}).reason,'owner-demo-selection-required');
  assert.equal(run({...x,verifiedAt:now-86400000,order:{...x.order,reconciledAt:now-86401000}},n).reason,'stale-or-mismatched-intent');
  assert.equal(run(x,x).reason,'both-markets-required');
  assert.equal(run({...x,fill:{...x.fill,accountId:'124'}},n).reason,'full-demo-reconciliation-required');
});
test('a pending or partial broker response, duplicate position or incorrect brackets cannot verify',()=>{
  const x=receipt('xau'),n=receipt('nas100');
  for(const fill of [{reconciled:false},{filledVolume:9},{stop:null},{target:1200},{positionId:n.fill.positionId}]){
    assert.equal(run({...x,fill:{...x.fill,...fill}},n).state,'blocked');
  }
});
test('cannot reuse another market contract even when the intent and fill agree',()=>{
  const x=receipt('xau'),n=receipt('nas100');
  assert.equal(run({...x,order:{...x.order,symbolId:2},fill:{...x.fill,symbolId:2}},n).reason,
    'matched-market-contract-required');
});
