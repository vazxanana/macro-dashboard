import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function fixture(...rules){
  let text='Gold, 1h.\n'+rules.map(x=>'- '+x).join('\n'), saved={}, writes=0, reads=0;
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  const env={now:()=>Date.UTC(2026,11,30,12),load:()=>structuredClone(saved),
    save:x=>{writes++;saved=structuredClone(x);},candles:()=>{reads++;return [];}};
  const ask=q=>S.turn(q,env,api)?.run();
  await ask('read my strategy');
  assert.ok((await ask('approve the rules')).ok);
  return {ask,counts:()=>[writes,reads],revise:()=>text+='\nupdated'};
}

test('inside one rule, a strict threshold excludes an inclusive endpoint',async()=>{
  const p=await fixture('Buy when RSI 14 is between 40 and 60 and RSI 14 crosses above 60.');
  const before=p.counts(),result=await p.ask('check the conditions in rule one');
  assert.match(result.text,/Rule 1 condition 1 and rule 1 condition 2.*No RSI value/);
  assert.equal(result.view.rows.length,1);
  assert.deepEqual(p.counts(),before);
});
test('separate unprovable overlaps, opposites and unrelated sides',async()=>{
  const p=await fixture('Buy when RSI 14 is between 40 and 60.','Buy when RSI 14 is between 60 and 80.',
    'Buy when the candle closes bullish.','Buy when the candle closes bearish.','Sell when the candle closes bearish.');
  assert.match((await p.ask('can rules one and two both pass?')).text,/No contradiction/);
  assert.match((await p.ask('can rules 3 and 4 pass together?')).text,/above and below its open/);
  assert.match((await p.ask('can rules 3 and 5 pass together?')).text,/No comparable pair/);
  const result=await p.ask('check rule compatibility');
  assert.equal(result.view.rows.length,2);
  assert.match(result.text,/No rules changed/);
});
test('cross and state checks on the same average are incompatible and retire on document change',async()=>{
  const p=await fixture('Buy when the close crosses above the 20 EMA.','Buy when the close is below the 20 EMA.');
  assert.match((await p.ask('show incompatible conditions')).text,/opposite orders/);
  p.revise();
  assert.match((await p.ask('check rule compatibility')).text,/document changed/);
});
