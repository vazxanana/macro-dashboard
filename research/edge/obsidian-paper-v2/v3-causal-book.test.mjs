import {test} from 'node:test';
import assert from 'node:assert/strict';
import {closedPrefix,buildCompletedV3Book,makeCausalModelLoader} from './v3-causal-book.mjs';
import {COMBINED_REVISION} from './v3-combined-forward-policy.mjs';

const edge=1795000200;
const bar=t=>({time:t,complete:true,open:100,high:101,low:99,close:100,volume:10});
const rows=Array.from({length:3010},(_,i)=>bar(edge-(3010-i)*300));
const seed={xau:rows.slice(0,-1),nas100:rows.slice(0,-1)};
const frames=(e=edge)=>Object.fromEntries([['xau','XAU_USD'],['nas100','NAS100_USD']].map(([s,instrument])=>[s,{
  source:'OANDA',instrument,closed:e===edge?rows:[...rows,bar(edge)],open:{time:e,receivedAt:e*1000+10,price:100}
}]));
test('requires a validated completed prefix and refuses open, revised, duplicated or future candles',()=>{
  assert.equal(closedPrefix(rows,edge),true);
  assert.equal(closedPrefix(rows.slice(0,-1),edge),false);
  assert.equal(closedPrefix([...rows.slice(0,-1),{...rows.at(-1),complete:false}],edge),false);
  assert.equal(closedPrefix([...rows.slice(0,-1),bar(edge)],edge),false);
  assert.equal(closedPrefix([...rows.slice(0,-1),rows.at(-2)],edge),false);
  assert.deepEqual(buildCompletedV3Book({history:{xau:rows,nas100:rows},through:edge}),{state:'blocked',reason:'completed-inputs-unverified'});
});
test('model loader appends only matching verified candles, caches the same boundary and rejects rewind',async()=>{
  let now=edge*1000+80, calls=0;
  const revision=COMBINED_REVISION, build=({through,history})=>{
    calls++;assert.equal(history.xau.at(-1).time,through-300);return {state:'completed-book',model:{revision,paper:{through}}};
  };
  const run=makeCausalModelLoader({seed,build,clock:()=>now,readContext:({through})=>({through})});
  const altered=frames();altered.xau.closed=[...rows.slice(0,-3),{...rows.at(-3),volume:99},...rows.slice(-2)];
  assert.equal((await run({revision,frames:altered})).reason,'model-overlap-unverified');
  assert.equal((await run({revision,frames:frames()})).state,'completed-book');
  assert.equal((await run({revision,frames:frames()})).state,'completed-book');
  assert.equal(calls,1);
  now+=300000;
  assert.equal((await run({revision,frames:frames(edge+300)})).state,'completed-book');
  assert.equal(calls,2);
  assert.equal((await run({revision,frames:frames()})).reason,'model-opening-window-invalid');
});
test('stale context or slow work yields no model or decision',async()=>{
  const revision=COMBINED_REVISION;
  let now=edge*1000+80;
  const stale=makeCausalModelLoader({seed,clock:()=>now,readContext:({through})=>({through:through-300})});
  assert.equal((await stale({revision,frames:frames()})).reason,'model-context-stale');
  const slow=makeCausalModelLoader({seed,clock:()=>now,readContext:({through})=>({through}),build:()=>{
    now=edge*1000+10001;return {state:'completed-book',model:{revision,paper:{through:edge}}};
  }});
  assert.equal((await slow({revision,frames:frames()})).reason,'model-open-expired');
});
