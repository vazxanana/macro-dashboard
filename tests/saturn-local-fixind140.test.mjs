import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function session(explain=true){
  const writes=[],chart={market:'NAS100',frame:'1h',activeChart:1};
  const env={now:()=>10000,chartState:()=>chart,deskCan:()=>true,desk:async cmd=>writes.push(cmd)};
  const queue=q=>I.turn(q,env),ask=q=>queue(q).run();
  await ask('Make an indicator that plots EMA 9 and EMA 21'+(explain?' and explain each line':''));
  return {ask,queue,writes,chart};
}

test('a contrast replaces the matching pair in one explained revision',async()=>{
  const s=await session();
  const r=await s.ask('Actually, I meant thirty four and twelve, not nine and twenty one');
  assert.match(r.text,/EMA 12 reacts faster.*EMA 34 smooths/);
  assert.match(r.text,/Allow 34 complete candles/);
  assert.match(r.text,/Preview 2 of 2/);
  assert.match((await s.ask('undo')).text,/EMA 9 reacts faster.*EMA 21 smooths/);
  assert.deepEqual(s.writes,[]);
});

test('an edit can opt into explanations, which survive subsequent changes',async()=>{
  const s=await session(false);
  const r=await s.ask('Set the slow one to 50 and explain both lines');
  assert.match(r.text,/EMA 9 reacts faster.*EMA 50 smooths/);
  const next=await s.ask('I meant EMA 12, not EMA 9');
  assert.match(next.text,/Corrected 9 to 12/);
  assert.match(next.text,/EMA 12 reacts faster.*EMA 50 smooths/);
  const fresh=await s.ask('Make an indicator that plots EMA 8 and EMA 30');
  assert.doesNotMatch(fresh.text,/reacts faster/);
  assert.deepEqual(s.writes,[]);
});

test('period roles survive swapping the two lines',async()=>{
  const s=await session();
  await s.ask('swap plot 1 and plot 2');
  const r=await s.ask('change the fast line to twelve');
  assert.match(r.text,/EMA 12 reacts faster.*EMA 21 smooths/);
  assert.match((await s.ask('list plots')).text,/EMA 21[\s\S]+EMA 12/);
  assert.deepEqual(s.writes,[]);
});

test('unsuccessful corrections cannot approve the old pair by accident',async()=>{
  for(const q of ['use 12 and 12','make the slow one 7','use 12 and 1001','I meant 12 and 34, not 10 and 21','use 12 and 34 and apply it','use 12 and 34?']){
    const s=await session();
    assert.equal((await s.ask(q)).ok,false,q);
    assert.match((await s.ask('approve')).text,/unresolved/);
    assert.match((await s.ask('keep current periods')).text,/Nothing applied/);
    assert.match((await s.ask('explain the formula')).text,/21/);
    assert.deepEqual(s.writes,[]);
  }
});

test('a moved chart cannot absorb a queued edit',async()=>{
  const s=await session(),pending=s.queue('use 12 and 34');
  s.chart.activeChart=2;
  assert.equal((await pending.run()).ok,false);
  assert.equal((await s.ask('I meant EMA 12, not EMA 9')).ok,false);
  s.chart.activeChart=1;
  const stale=s.queue('approve');
  assert.match((await s.ask('use 12 and 34')).text,/EMA 12 reacts faster.*EMA 34 smooths/);
  assert.equal((await stale.run()).ok,false);
  assert.deepEqual(s.writes,[]);
});
