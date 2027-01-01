import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function session(){
  let at=10000;
  const chart={market:'NAS100',frame:'1h',activeChart:1},writes=[];
  const env={now:()=>at,chartState:()=>chart,deskCan:()=>true,desk:async x=>writes.push(x)};
  const queue=q=>I.turn(q,env),ask=q=>queue(q).run();
  await ask('Make an indicator that plots EMA 9 and EMA 21');
  return {ask,queue,chart,writes,tick:n=>at+=n,env};
}

test('one spoken answer completes a partial pair and makes a single undoable revision',async()=>{
  const s=await session();
  assert.match((await s.ask('set both periods to twelve then explain both lines')).text,/kept 12/);
  assert.match((await s.ask('what did you keep?')).text,/kept 12/);
  const reply=await s.ask('actually thirty-four please');
  assert.match(reply.text,/EMA 12 reacts faster.*EMA 34 smooths/);
  assert.match(reply.text,/Preview 2 of 2/);
  assert.match((await s.ask('undo')).text,/EMA 9.*EMA 21/s);
  assert.deepEqual(s.writes,[]);
});

test('retain the only usable period regardless of which slot failed',async()=>{
  for(const q of ['use 1 and 12','use 12 and 1001','use 12 and 12','use 12 and','set both periods to 12 and','use something and twelve','use twelve and something']){
    const s=await session();
    assert.match((await s.ask(q)).text,/kept 12/,q);
    const reply=await s.ask('use the current slow period');
    assert.match(reply.text,/Fast period 9 → 12, slow period 21 → 21/,q);
    assert.deepEqual(s.writes,[]);
  }
});

test('respect the requested fast or slow role until a valid answer arrives',async()=>{
  const s=await session();
  assert.match((await s.ask('change the slow line to 8')).text,/above 9/);
  for(const x of ['5','9','12.5','1001','21?'])assert.match((await s.ask(x)).text,/above 9/);
  assert.match((await s.ask('thirty')).text,/slow period 21 → 30/);
  assert.match((await s.ask('make the fast one 44')).text,/below 30/);
  assert.match((await s.ask('use twelve')).text,/Fast period 9 → 12, slow period 30 → 30/);
  assert.deepEqual(s.writes,[]);
});

test('a retry or reminder cannot extend the two-minute answer window',async()=>{
  const s=await session();
  await s.ask('use 12 and 12');
  s.tick(119999);
  await s.ask('which period is missing?');
  const pending=s.queue('35');
  s.tick(1);
  assert.match((await pending.run()).text,/expired/);
  assert.match((await s.ask('approve')).text,/unresolved/);
  assert.deepEqual(s.writes,[]);
});

test('changed charts, backwards clocks and superseding edits invalidate a queued answer',async()=>{
  for(const update of [s=>s.chart.activeChart=2,s=>s.tick(-1),s=>s.ask('use 15 and 40')]){
    const s=await session();
    await s.ask('use 12 and 12');
    const pending=s.queue('34');
    await update(s);
    assert.equal((await pending.run()).ok,false);
    assert.deepEqual(s.writes,[]);
  }
});

test('keeping the preview, switching topics or releasing the session clears a bare number',async()=>{
  for(const update of [s=>s.ask('keep current periods'),s=>s.ask('list plots'),s=>I.release(s.env)]){
    const s=await session();
    await s.ask('use 12 and 12');
    await update(s);
    assert.equal(s.queue('34'),null);
    assert.deepEqual(s.writes,[]);
  }
});

test('route a short answer only when its question is still visible and current',async()=>{
  for(const update of [s=>s.chart.activeChart=2,s=>s.tick(120000),()=>{}]){
    const s=await session();
    const {text}=await s.ask('use 12 and 12');
    assert.equal(I.ownsPeriodReply('thirty four',s.env,text),true);
    assert.equal(I.ownsPeriodReply('what did you keep?',s.env,text),true);
    assert.equal(I.ownsPeriodReply('keep current periods',s.env,text),true);
    assert.equal(I.ownsPeriodReply('34 and apply',s.env,text),false);
    update(s);
    const latest=s.chart.activeChart!==1||s.env.now()>10000?text:'Another reply';
    assert.equal(I.ownsPeriodReply('34',s.env,latest),false);
    assert.equal(I.ownsPeriodReply('34',s.env,text),false);
    assert.deepEqual(s.writes,[]);
  }
});
