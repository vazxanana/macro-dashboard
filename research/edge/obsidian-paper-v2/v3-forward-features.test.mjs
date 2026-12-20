import assert from 'node:assert/strict';
import {test} from 'node:test';
import {evaluateForwardV3,forwardFeatures} from './v3-forward-features.mjs';

const t=1800000000;
const input=Array.from({length:30*288},(_,i)=>({time:t-(30*288-i)*300,open:100,high:101,low:99,close:100,volume:100,complete:true}));
const x={id:'n',market:'nasdaq',rule:'l9',direction:1,t,net:null,end:Infinity,record:{t,first:t,status:'open',kind:'obsidian-l9',market:'nas100',side:1,entry:100,stop:99,target:103}};
const ctx={now:t+1,start:t-600,source:'oanda-mid-m5-forward',releaseRevision:'7b86f4d67e56',seen:new Set(),brokerFlat:true};
test('completed OANDA candles create a V3 shadow ticket using the same research feature functions',()=>{
  const data={nas100:input,xau:input};
  const r=evaluateForwardV3([x],data,ctx);
  assert.equal(r.state,'review');
  assert.equal(r.intents[0].symbol,'NAS100');
  const future={...input.at(-1),time:t,volume:99999,high:100000,close:99990};
  assert.deepEqual(evaluateForwardV3([x],{...data,nas100:[...input,future]},ctx),r,'even a completed-looking future bar is ignored');
  const thin=input.slice();thin[thin.length-1]={...thin.at(-1),volume:49};
  assert.equal(evaluateForwardV3([x],{...data,nas100:thin},ctx).state,'no-signal','clock-matched low relative volume prevents the ticket');
});
test('a forming, missing or stale leg is not turned into a signal',()=>{
  const short=input.slice(0,-1); const forming={...input.at(-1),complete:false};
  assert.equal(evaluateForwardV3([x],{xau:input,nas100:[...short,forming]},ctx).state,'not-ready');
  const f=forwardFeatures([x],{xau:input.slice(-100),nas100:input.slice(-100)},t);
  assert.equal(f.facts.has(x),false,'H1 warm-up is required');
  assert.equal(evaluateForwardV3([x],{xau:input.slice(-100),nas100:input.slice(-100)},ctx).state,'feature-gap');
});

test('missing or newer release identity refuses a shadow ticket before feature evaluation',()=>{
  for(const releaseRevision of [undefined,null,'043c34464cc5','unknown']){
    const data={get xau(){throw new Error('must not evaluate a mismatched release')},nas100:input};
    assert.deepEqual(evaluateForwardV3([x],data,{...ctx,releaseRevision}),{state:'release-mismatch',intents:[]});
  }
});
