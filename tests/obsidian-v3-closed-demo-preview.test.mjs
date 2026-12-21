import test from 'node:test';
import assert from 'node:assert/strict';
import {DEMO_HOST} from '../council/obsidian-v3-demo-guard.mjs';
import {reviewClosedDemoCandidate} from '../council/obsidian-v3-closed-demo-preview.mjs';
const edge=1797810600000, now=edge+301000;
const selection={kind:'demo',owned:true,accountId:'123',key:'a'.repeat(43)};
const candidate={market:'gold',kind:'market',side:'buy',openedAt:edge,observedAt:edge+300400,
  completedThrough:edge+300000,entry:20000,stop:19900,target:20200,tickSize:.01};
const contract={accountId:'123',symbolId:42,contractVerified:true,pointDistancesVerified:true,digits:2,minProtectionTicks:10};
const snapshot={host:DEMO_HOST,accountId:'123',environment:'demo',grantDemoOnly:true,tradeAuthorized:true,
  market:'xau',symbolId:42,currency:'USD',tickSize:.01,minProtectionTicks:10,positions:[],orders:[],
  reconciledAt:now-50,quote:{bid:20004,ask:20006,at:now-50}};
const run=(o={})=>reviewClosedDemoCandidate({selection,candidate,contract,snapshot,now,...o});
test('checks causal V3 only without claiming any actual demo fill',()=>{
  assert.deepEqual(run(),{state:'paper-compatible',market:'gold',brokerFillVerified:false,ordersSent:0});
  assert.equal(run({snapshot:{...snapshot,environment:'live'}}).reason,'owner-demo-snapshot-required');
  assert.equal(run({snapshot:{...snapshot,orders:[{}]}}).reason,'fresh-flat-account-required');
  assert.equal(run({candidate:{...candidate,tickSize:.1}}).reason,'verified-market-contract-required');
  assert.equal(run({snapshot:{...snapshot,quote:{...snapshot.quote,at:now-3000}}}).reason,'invalid-or-stale-quote');
});
test('rejects spread or broker stop distance even if original paper entry could pass',()=>{
  assert.equal(run({snapshot:{...snapshot,quote:{...snapshot.quote,bid:19970}}}).reason,'spread-exceeds-order-bound');
  assert.equal(run({contract:{...contract,minProtectionTicks:100},snapshot:{...snapshot,minProtectionTicks:100}})
    .reason,'broker-stop-distance-too-small');
});
test('checks Nasdaq sell with the ask on the protective side',()=>{
  assert.equal(run({candidate:{...candidate,market:'nasdaq',side:'sell',stop:20100,target:19800},
    contract:{...contract,shortSelling:true},snapshot:{...snapshot,market:'nas100'}}).state,'paper-compatible');
});
