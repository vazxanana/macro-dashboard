import {test} from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';

async function checked(){
  let doc='Gold, 1h.\n- Buy when RSI is above 50.\n- Risk 1% per trade.';
  let saved={},reads=0;
  const env={
    now:()=>Date.UTC(2026,1,11,15,30),
    load:()=>structuredClone(saved),save:m=>{saved=structuredClone(m);},
    chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:1}),
    candles:async()=>{reads++;return [];}
  };
  const api=async b=>b.action==='companionList'?{files:[{id:'a',name:'plan.md',indexed:true}]}:{id:'a',text:doc};
  const say=q=>strategy.turn(q,env,api)?.run();
  await say('read my strategy');
  assert.equal((await say('approve the rules')).ok,true);
  assert.match((await say('check my strategy')).text,/UNKNOWN/);
  return {say,env,reads:()=>reads,change(){doc+='\nNew rule.';}};
}

test('explanations use the checked snapshot and reserve source quotations for read-only cards',async()=>{
  const p=await checked(),initial=p.reads();
  const result=await p.say('where did rule one come from?');
  assert.match(result.view.rows[0].quote,/Buy when RSI/);
  assert.doesNotMatch(result.text,/Buy when RSI/);
  assert.deepEqual(result.view.actions,[]);
  assert.match((await p.say('what did you assume?')).text,/RSI length 14 assumed/);
  assert.match((await p.say('which conditions are unknown?')).text,/Rule 1.*unknown/i);
  assert.equal(p.reads(),initial);
});

test('manual review separates excluded management wording from unknown candle data',async()=>{
  const p=await checked();
  const result=await p.say('what needs manual review?');
  assert.ok(result.view.rows.some(r=>/Risk 1%/.test(r.quote)));
  assert.deepEqual(result.view.actions,[]);
  assert.doesNotMatch(result.text,/Risk 1%/);
});

test('changed documents invalidate evidence and unrelated or negated requests never become source follow-ups',async()=>{
  const p=await checked();
  for(const q of ['do not quote rule one','quote rule 1 and draw it','what data is missing and buy'])
    assert.equal(strategy.hasFollowup(q,p.env),false);
  p.change();
  const r=await p.say('show the quote for rule 1');
  assert.equal(r.ok,false);
  assert.equal(r.view,null);
  assert.equal(strategy.hasFollowup('which conditions are unknown?',p.env),false);
});
