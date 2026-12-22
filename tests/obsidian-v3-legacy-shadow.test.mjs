import test from 'node:test';
import assert from 'node:assert/strict';
import {compareLegacyEntry} from '../council/obsidian-v3-legacy-shadow.mjs';
const edge=1797810600000, now=edge+301000;
const candidate={market:'nasdaq',kind:'market',side:'buy',openedAt:edge,observedAt:edge+300400,
  completedThrough:edge+300000,entry:20000,stop:19900,target:20200};
const quote={market:'nasdaq',at:now-50,bid:20049,ask:20050};
test('simulate original 0.5R tolerance only after a closed candle with protection',()=>{
  assert.deepEqual(compareLegacyEntry({candidate,quote,now}),{state:'paper-comparison',
    observedDelayMs:301000,moveR:.5,paper:{entry:20050,stop:19950,takeProfit:20250},ordersSent:0});
  assert.equal(compareLegacyEntry({candidate,quote:{...quote,ask:20051},now}).reason,'outside-original-price-tolerance');
  const sell={...candidate,side:'sell',stop:20100,target:19800};
  assert.deepEqual(compareLegacyEntry({candidate:sell,quote:{...quote,bid:19950,ask:19951},now}).paper,
    {entry:19950,stop:20050,takeProfit:19750});
});
test('stale quotes, incomplete evidence, limits and moves through protection never simulate a fill',()=>{
  for(const [request,reason] of [
    [{candidate:{...candidate,kind:'limit'}},'unverified-closed-candle-candidate'],
    [{candidate:{...candidate,completedThrough:edge}},'unverified-closed-candle-candidate'],
    [{quote:{...quote,at:now+1}},'invalid-or-stale-quote'],
    [{quote:{...quote,at:now-3000}},'invalid-or-stale-quote'],
    [{now:edge+900001},'expired'],
    [{quote:{...quote,bid:19899,ask:19900}},'benchmark-bracket-already-crossed'],
  ]) assert.deepEqual(compareLegacyEntry({candidate,quote,now,...request}),{state:'skip',reason,ordersSent:0});
});
