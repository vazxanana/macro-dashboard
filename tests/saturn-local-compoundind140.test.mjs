import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

function session(){
  const writes=[],chart={market:'NAS100',frame:'1h'};
  let now=10000;
  const env={now:()=>now,chartState:()=>chart,deskCan:()=>true,desk:async action=>writes.push(action)};
  const queue=q=>I.turn(q,env);
  return {writes,chart,queue,ask:q=>queue(q).run(),expire:()=>{now+=120000;}};
}

const request='Build a two-line EMA indicator and explain how it works';
test('asks for missing periods and explains the exact preview on the next turn',async()=>{
  const s=session();
  assert.match((await s.ask(request)).text,/which two EMA periods/i);
  const reply=await s.ask('21 and 9');
  assert.ok(reply.ok);
  assert.match(reply.text,/EMA 9 reacts faster.*EMA 21 smooths/);
  assert.match(reply.text,/Allow 21 complete candles/);
  assert.match(reply.text,/approve/);
  assert.deepEqual(s.writes,[]);
});

test('explanation leaves formula and approval requirement intact',async()=>{
  const base='Make an indicator that plots EMA 9 and EMA 21';
  const spec=I.parse(base).spec;
  for(const q of [base+', then explain each line','Build a two-line EMA indicator with periods 9 and 21 and explain it']){
    const s=session();
    assert.deepEqual(I.parse(q).spec,spec);
    const reply=await s.ask(q);
    assert.ok(reply.ok);
    assert.match(reply.text,/Inputs — close/);
    assert.match(reply.text,/not on the chart yet/);
    assert.deepEqual(s.writes,[]);
  }
});

test('additional actions never become approval or a partial preview',async()=>{
  for(const extra of [' and apply it',', then delete all drawings',' and approve']){
    const s=session();
    const reply=await s.ask('Build a two-line EMA indicator with periods 9 and 21 and explain it'+extra);
    assert.equal(reply.ok,false);
    assert.doesNotMatch(reply.text,/Script “/);
    assert.deepEqual(s.writes,[]);
  }
});

test('periods only answer a recent question on the same chart',async()=>{
  for(const change of [s=>s.expire(),s=>s.queue('hello'),s=>{s.chart.market='EURUSD';}]){
    const s=session();
    await s.ask(request);
    change(s);
    const result=await s.queue('9 and 21')?.run();
    assert.ok(!result?.ok);
    assert.deepEqual(s.writes,[]);
  }
});
