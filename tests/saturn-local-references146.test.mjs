import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function fixture(){
  const line='Buy when the close is above the 20 EMA and the 50 EMA.';
  let text='Gold, 1h.\r\n- '+line+' Buy when the candle closes bullish.\r\n- '+line;
  let saved={},reads=0,writes=0;
  const now=Date.UTC(2026,11,30,12);
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{saved=structuredClone(v);writes++;},
    chartState:()=>({market:'xau',frame:'1h',ready:true}),candles:()=>{
      reads++;
      return Array.from({length:100},(_,i)=>({time:now/1000-(100-i)*3600,open:10,close:9,low:8,high:11}));
    }};
  const ask=q=>S.turn(q,env,api)?.run();
  await ask('read my strategy');
  assert.ok((await ask('approve the rules')).ok);
  assert.ok((await ask('check my strategy')).ok);
  return {ask,counts:()=>[reads,writes],revise:()=>text+='\nchanged'};
}

test('an ambiguous line requires an explicit rule without disturbing the trace',async()=>{
  const p=await fixture(),before=p.counts();
  assert.match((await p.ask('trace source line three')).text,/Rule 3 · condition 1/);
  const ambiguous=await p.ask('trace line 2');
  assert.equal(ambiguous.ok,false);
  assert.match(ambiguous.text,/Choose rule 1 or 2/);
  assert.equal((await p.ask('trace line 2 rule 3')).ok,false);
  assert.match((await p.ask('repeat the trace')).text,/Rule 3/);
  assert.match((await p.ask('trace line 2 rule 2')).text,/Rule 2/);
  assert.deepEqual(p.counts(),before);
});

test('repeated wording and repeated candle evidence are separately inspectable',async()=>{
  const p=await fixture(),before=p.counts();
  await p.ask('trace condition two of rule one');
  const source=await p.ask('is this passage repeated?');
  assert.match(source.text,/1 other checked passage.*Rule 3 · extracted line 3/s);
  assert.equal(source.view.rows.length,2);
  const evidence=await p.ask('show repeated checks');
  assert.match(evidence.text,/1 other condition.*share an input.*trace condition 2 of rule 3/s);
  assert.match((await p.ask('trace condition 2 of rule 3')).text,/Rule 3 · condition 2/);
  assert.equal((await p.ask('trace condition 3 of rule 3')).ok,false);
  assert.match((await p.ask('repeat the trace')).text,/Rule 3 · condition 2/);
  assert.deepEqual(p.counts(),before);
});

test('a changed document retires reference lookup',async()=>{
  const p=await fixture();
  await p.ask('trace rule one');
  p.revise();
  assert.equal((await p.ask('show repeated checks')).ok,false);
});
