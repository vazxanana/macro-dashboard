import {test} from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const rows=(a,b,days,market='xau',frame='1h',type='ema')=>
  days.map(n=>({a,b,type,market,frame,day:'2026-12-'+n}));
function fixture(pairs){
  const memory={planner:{pairs}},st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true},writes=[];
  const now=Date.UTC(2026,11,30);
  const bars=Array.from({length:100},(_,i)=>({time:now/1000-(100-i)*3600,open:100,high:101,low:99,close:100}));
  const env={load:()=>memory,save:m=>writes.push(m),now:()=>now,chartState:()=>({...st}),
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars,sec:()=>3600,TZ:0,fmt:String,replay:()=>false}),
    deskCan:()=>false,desk:async a=>writes.push(a),plannerLearningAllowed:()=>true};
  return {env,st,writes,ask:q=>P.turn(q,env).run()};
}
test('local pair and explicit average type take priority',async()=>{
  const f=fixture([...rows(9,21,[21,22]),...rows(8,30,[21,22,23],'eurusd'),
    ...rows(12,40,[20,21,22],'xau','1h','sma'),...rows(6,16,[20,21,22],'xau','4h')]);
  const r=await f.ask('what are my usual EMAs?');
  assert.match(r.text,/EMA 9\/21.*2026-12-21, 2026-12-22/);
  assert.doesNotMatch(r.text,/8\/30|12\/40|6\/16/);
  assert.deepEqual(f.writes,[]);
});
test('same market fallback counts distinct days only',async()=>{
  const f=fixture([...rows(9,21,[21,21,31,32]),...rows(9,21,[22],'xau','4h')]);
  assert.match((await f.ask('show my crossover history')).text,/across intervals.*2 UTC days/s);
  const g=fixture(rows(9,21,[21,21,31,32]));
  assert.match((await g.ask('preview my usual averages')).text,/second day/);
});
test('ties do not create a plan',async()=>{
  const f=fixture([...rows(9,21,[21,22]),...rows(8,30,[21,22])]);
  assert.match((await f.ask('preview my usual averages')).text,/tie/);
  assert.deepEqual(f.writes,[]);
});
test('queued requests respect paused learning, panel switches and new chats',async()=>{
  const f=fixture(rows(9,21,[21,22]));
  const queue=()=>P.turn('preview my usual averages',f.env);
  const a=queue(); P.drop(f.env);
  assert.equal((await a.run()).ok,false);
  const b=queue(); f.st.activeChart=2;
  assert.equal((await b.run()).ok,false);
  const c=queue(); f.env.plannerLearningAllowed=()=>false;
  assert.match((await c.run()).text,/paused/);
  assert.deepEqual(f.writes,[]);
});
test('compare the recorded days for tied pairs and explicitly select one for a preview',async()=>{
  const f=fixture([...rows(9,21,[21,24]),...rows(8,30,[22,24])]);
  assert.match((await f.ask('preview my usual averages')).text,/tie/);
  assert.match((await f.ask('why are they tied?')).text,/once per UTC date.*2 pairs tied/s);
  const report=await f.ask('compare the first and second pairs');
  assert.match(report.text,/Shared UTC dates · 2026-12-24.*9\/21 only · 2026-12-21.*8\/30 only · 2026-12-22/s);
  assert.match((await f.ask('which pair did I approve last?')).text,/order within that day/);
  assert.match((await f.ask('preview the second pair')).text,/You selected EMA 8\/30/);
  assert.deepEqual(f.writes,[]);
});
test('timeframe attribution and weekly windows deduplicate approval dates',async()=>{
  const f=fixture([...rows(9,21,[24]),...rows(9,21,[23,24],'xau','4h'),...rows(12,30,[24,25],'xau','1h','sma')]);
  await f.ask('what are my usual EMAs?');
  const reply=await f.ask('which timeframes did you count?');
  assert.match(reply.text,/1h \(2026-12-24\).*4h \(2026-12-23, 2026-12-24\)/);
  assert.doesNotMatch(reply.text,/SMA/);
  assert.match((await f.ask('what about the last seven days?')).text,/1 recorded day vs 1 previously/);
  assert.deepEqual(f.writes,[]);
});
test('a stale or invalid choice cannot borrow the current chart or silently change pairs',async()=>{
  for(const invalidate of [f=>f.st.activeChart=2,f=>f.env.now=()=>Date.UTC(2026,11,30,0,5),
    f=>f.env.load().planner.pairs.reverse(),f=>f.env.plannerLearningAllowed=()=>false]){
    const f=fixture([...rows(9,21,[21,22]),...rows(8,30,[21,22])]);
    await f.ask('show my crossover history');
    assert.equal((await f.ask('preview pair 5')).ok,false);
    invalidate(f);
    assert.equal((await f.ask('preview pair 1')).ok,false);
    assert.deepEqual(f.writes,[]);
  }
});
test('a question reads the selection without writing a plan and release clears the list',async()=>{
  const f=fixture(rows(9,21,[21]));
  await f.ask('show my crossover history');
  assert.match((await f.ask('preview pair 1?')).text,/2026-12-21/);
  P.release(f.env);
  assert.equal(P.turn('which pair did I approve last?',f.env),null);
  assert.deepEqual(f.writes,[]);
});
test('a tied crossover selection preserves the rest of a multi-step chart plan',async()=>{
  const f=fixture([...rows(9,21,[21,22]),...rows(8,30,[21,22])]);
  assert.match((await f.ask('mark crosses of my usual emas and add vwap')).text,/tied/);
  const result=await f.ask('the second one');
  assert.match(result.text,/Selected EMA 8\/30/);
  assert.match(result.text,/vwap/i);
  assert.deepEqual(f.writes,[]);
});
test('a queued choice is invalidated when approval evidence changes',async()=>{
  const f=fixture([...rows(9,21,[21,22]),...rows(8,30,[21,22])]);
  await f.ask('mark crosses of my usual emas and add vwap');
  const pending=P.turn('the first one',f.env);
  f.env.load().planner.pairs.pop();
  assert.match((await pending.run()).text,/history changed/);
  assert.deepEqual(f.writes,[]);
});
