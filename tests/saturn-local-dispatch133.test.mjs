import {test} from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

function fixture(){
  let reads=0;
  const now=1800000000,st={activeChart:1,market:'xau',frame:'1h',ready:true,layout:1};
  const bars=Array.from({length:90},(_,i)=>({time:now-(90-i)*3600,open:100,close:100,high:101,low:99}));
  const env={chartState:()=>{reads++;return {...st};},now:()=>now*1000,deskCan:()=>false,
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars})};
  return {env,reads:()=>reads,ask:q=>P.turn(q,env).run()};
}
test('unrelated dialogue does not touch the chart adapter during routing',()=>{
  const f=fixture();
  assert.equal(P.turn('good morning',f.env),null);
  assert.equal(P.turn('how are you today?',f.env),null);
  assert.equal(f.reads(),0);
});
test('standalone drawing bypasses legacy readers and reads the chart only on execution',async()=>{
  const f=fixture(),unexpected=()=>assert.fail('legacy dispatch');
  const request=P.turn('draw a demand zone',f.env,{plan:unexpected,context:unexpected});
  assert.ok(request);
  assert.equal(f.reads(),0);
  await request.run();
  assert.ok(f.reads()>0);
  assert.equal(P.parse('draw a demand zone'),null);
  assert.equal(P.parse('draw a demand zone',{min:1}).spec.items.length,1);
});
test('compound edits share their changes without mutating the source on success or rejection',()=>{
  const original={items:[9,21].map(n=>({kind:'ma',type:'ema',n}))};
  const edited=P.revise('change the slow one to 34 then change the fast one to 12',original);
  assert.deepEqual(edited.spec.items.map(x=>x.n),[12,34]);
  const rejected=P.revise('change the slow one to 34 then change the fast one to 34',{...original,items:[...original.items,{kind:'signal',type:'ema',a:9,b:21}]});
  assert.match(rejected.ask,/both averages/i);
  assert.deepEqual(original.items.map(x=>x.n),[9,21]);
});
test('superseded edits and standalone requests cannot overwrite a later preview',async()=>{
  const f=fixture(),early=P.turn('draw a demand zone',f.env);
  await P.propose(f.env,{items:[9,21].map(n=>({kind:'ma',type:'ema',n}))});
  assert.equal((await early.run()).ok,false);
  const stale=P.turn('change the slow one to 55',f.env);
  await f.ask('change the slow one to 34');
  assert.equal((await stale.run()).ok,false);
  assert.match((await f.ask('show the preview')).text,/EMA 34/);
});
test('orders and alerts inside multi-part drawings still need clarification',()=>{
  assert.ok(P.parse('draw a demand zone and vwap and buy gold').asks.some(x=>x.part==='the order'));
  assert.ok(P.parse('draw a demand zone and vwap and alert me').asks.some(x=>x.part==='the alert'));
});
