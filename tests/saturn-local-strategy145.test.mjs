import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function fixture(mode='short'){
  let text='Gold, 1h.\n- Buy when the close is above the 20 EMA and the 50 EMA.\n- Buy when the candle closes bullish.';
  let now=Date.UTC(2026,11,30,12),saved={},reads=0,writes=0;
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{saved=structuredClone(v);writes++;},
    chartState:()=>({market:'xau',frame:'1h',ready:true}),candles:()=>{
      reads++;
      return mode==='empty'?[]:[{time:now/1000-(mode==='old'?21600:3600),open:10,close:9,low:8,high:11}];
    }};
  const ask=q=>S.turn(q,env,api)?.run();
  await ask('read my strategy');
  assert.ok((await ask('approve the rules')).ok);
  assert.ok((await ask('check my strategy')).ok);
  await ask('show the recheck list');
  return {ask,env,counts:()=>[reads,writes],edit:()=>text+='\nrevision',expire:()=>now+=300000};
}

test('an issue guide keeps the original wording and uses the largest shared warmup',async()=>{
  const p=await fixture(),before=p.counts();
  const r=await p.ask('how do I verify issue one?');
  assert.match(r.text,/Load at least 20 valid closed candles on XAU 1h/);
  assert.match(r.view.rows[0].quote,/20 EMA and the 50 EMA/);
  assert.deepEqual(r.view.actions,[]);
  assert.match((await p.ask('which other rules share this gap?')).text,/1 other affected.*condition 2.*49 closed candles/s);
  assert.match((await p.ask('what else is blocking this rule?')).text,/Condition 2 .*unknown.*saved result has not changed/s);
  assert.match((await p.ask('next issue')).text,/Issue 2.*condition 2/s);
  assert.deepEqual(p.counts(),before);
});

test('a known failure does not imply missing candles',async()=>{
  const p=await fixture();
  await p.ask('last issue');
  assert.match((await p.ask('how do I verify this issue?')).text,/open and close/);
  assert.match((await p.ask('what else needs that data?')).text,/cannot establish a shared data gap/);
});

test('the guide distinguishes missing and stale feeds and retires on document changes or expiry',async()=>{
  const p=await fixture('empty');
  assert.match((await p.ask('how do I verify issue 1')).text,/feed is connected/);
  p.edit();
  assert.equal((await p.ask('what else needs this data?')).ok,false);
  const q=await fixture('old');
  assert.match((await q.ask('how can we check issue one')).text,/market was closed/);
  q.expire();
  assert.equal(S.hasFollowup('how do I verify this issue?',q.env),false);
});
