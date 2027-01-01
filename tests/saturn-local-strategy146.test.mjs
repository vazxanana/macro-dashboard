import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function checked(empty=false){
  let text='Gold, 1h.\r\n- Buy when the close is above the 20 EMA and the 50 EMA.\r\n- Buy when the candle closes bullish.';
  let now=Date.UTC(2026,11,30,12),saved={},reads=0,writes=0;
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{saved=structuredClone(v);writes++;},
    chartState:()=>({market:'xau',frame:'1h',ready:true}),candles:()=>{
      reads++;
      return empty?[]:[{time:now/1000-3600,open:10,close:9,low:8,high:11}];
    }};
  const ask=q=>S.turn(q,env,api)?.run();
  await ask('read my strategy');
  assert.ok((await ask('approve the rules')).ok);
  assert.ok((await ask('check my strategy')).ok);
  return {ask,env,counts:()=>[reads,writes],edit:()=>text+='\nrevision',expire:()=>now+=300000};
}

test('the source walk keeps issue order separate from passage order',async()=>{
  const p=await checked(),before=p.counts();
  await p.ask('show the recheck list');
  await p.ask('explain issue two');
  const a=await p.ask('where did this issue come from?');
  assert.match(a.text,/Rule 1 · condition 2 of 2/);
  assert.match(a.view.rows[0].head,/extracted line 2/);
  assert.match(a.view.rows[0].quote,/20 EMA and the 50 EMA/);
  assert.deepEqual(a.view.actions,[]);
  assert.match((await p.ask('next checked passage')).text,/Rule 2 · condition 1/);
  assert.equal((await p.ask('next checked passage')).ok,false);
  assert.match((await p.ask('repeat the trace')).text,/Rule 2/);
  assert.match((await p.ask('back to my original issue')).text,/Rule 1 · condition 2/);
  assert.match((await p.ask('next issue')).text,/Issue 3/);
  assert.deepEqual(p.counts(),before);
});

test('links use the saved candle and keep the current condition selected',async()=>{
  const p=await checked(),before=p.counts();
  await p.ask('show chart evidence for rule one');
  await p.ask('next condition');
  const r=await p.ask('which other rules used this candle?');
  assert.match(r.text,/1 other condition with the same timeframe.*Rule 2, condition 1/s);
  assert.match(r.view.rows[1].quote,/bullish/);
  assert.match((await p.ask('where else was this condition used?')).text,/0 other conditions/);
  assert.match((await p.ask('previous condition')).text,/condition 1 of 2/);
  assert.deepEqual(p.counts(),before);
});

test('an unavailable candle, edited document or expired check cannot supply a link',async()=>{
  const p=await checked(true);
  await p.ask('trace rule one');
  assert.equal((await p.ask('what else used this candle?')).ok,false);
  p.edit();
  assert.equal((await p.ask('next checked rule')).ok,false);
  const q=await checked();
  await q.ask('trace rule two');
  q.expire();
  assert.equal(S.hasFollowup('repeat the trace',q.env),false);
});
