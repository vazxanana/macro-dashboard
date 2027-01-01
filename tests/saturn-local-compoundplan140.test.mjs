import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

function session(){
 let at=36e7;
 const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
 const writes=[],reads=[];
 const env={now:()=>at,chartState:()=>({...st}),deskCan:()=>false,
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
  load:()=>({}),save:v=>writes.push(v),desk:async v=>{writes.push(v);return [];},
  candles:async(...args)=>{reads.push(args);return [];}};
 const queue=q=>P.turn(q,env),ask=q=>queue(q).run();
 return {ask,queue,writes};
}
const pair='add EMA 20 and EMA 50';
test('an explanation stays attached to the numbered preview through an edit',async()=>{
 const {ask,writes}=session();
 const first=await ask(pair+' then explain each step');
 assert.match(first.text,/Nothing is drawn yet/);
 assert.equal(first.text.match(/worked out from closed candles/g)?.length,2);
 const changed=await ask('change step one to EMA 25');
 assert.match(changed.text,/25/);
 assert.match(changed.text,/worked out from closed candles/);
 assert.deepEqual(writes,[]);
});
test('a queued explanation cannot replace the next request',async()=>{
 const {queue,writes}=session();
 const stale=queue(pair+' and tell me why');
 const active=queue(pair+' and walk me through it');
 assert.equal((await stale.run()).ok,false);
 assert.match((await active.run()).text,/worked out from closed candles/);
 assert.deepEqual(writes,[]);
});
test('explanation routing excludes embedded actions, labels and indicator creation',()=>{
 for(const q of [pair+' then explain and approve',pair+' then buy and explain','draw a label called "explain it"','make a custom indicator and explain it','draw a trend line without support and explain it'])
  assert.equal(P.explainedPlan(q),null,q);
});
test('combined level and zone request retains both types of drawing',()=>{
 const r=P.explainedPlan("mark yesterday's high and low, draw supply and demand, then explain what you found");
 for(const k of ['day','zone'])assert.ok(r.spec.items.some(it=>it.kind===k),k);
});
