import test from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';

async function review(lines){
  let text='Gold, 1h.\n- '+lines.join('\n- ');
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  const env={now:()=>Date.UTC(2026,11,30,12),load:()=>null,save:()=>assert.fail('write'),
    chartState:()=>({market:'xau',frame:'1h',ready:true}),candles:()=>assert.fail('no market data needed')};
  const ask=q=>strategy.turn(q,env,api)?.run();
  await ask('read my strategy');
  return {ask,edit:()=>text+=' Revised.'};
}
const joint='check joint compatibility for long entries';
test('explain a price cycle that no single pair contradicts',async()=>{
  const p=await review(['Buy when the close is above the 20 EMA.','Buy when the 20 EMA is above the 50 EMA.',
    'Buy when the close is below the 50 EMA.','Exit longs when the close is above the 20 EMA.']);
  const result=await p.ask('can rules one, two and three all pass together?');
  assert.match(result.text,/close > ema 20 > ema 50 > close/i);
  assert.equal(result.view.rows.length,3);
  assert.deepEqual(result.view.actions,[]);
  assert.match((await p.ask(joint+' without rule two')).text,/No supported contradiction/);
  assert.match((await p.ask(joint)).text,/greater than itself/);
  assert.match((await p.ask('can rules one, two and four pass together')).text,/direction and stage/);
  p.edit();
  assert.match((await p.ask(joint)).text,/document changed/);
});
test('time intersection identifies the three relevant restrictions and omits a redundant fourth',async()=>{
  const p=await review(['Only trade between 00:00 and 16:00 UTC.','Only trade between 08:00 and 00:00 UTC.',
    'Only trade between 16:00 and 08:00 UTC.','Only trade between 01:00 and 23:00 UTC.']);
  const result=await p.ask(joint);
  assert.match(result.text,/No UTC times in common/);
  assert.deepEqual(result.view.rows.map(r=>r.id),[1,2,3]);
  assert.match((await p.ask(joint+' without rule three')).text,/08:00–16:00/);
});
test('three overlapping pairs of weekday lists can have no shared weekday',async()=>{
  const p=await review(['Only trade on Mondays and Tuesdays.','Only trade on Tuesdays and Wednesdays.','Only trade on Mondays and Wednesdays.']);
  assert.match((await p.ask(joint)).text,/No UTC weekdays in common/);
  assert.match((await p.ask(joint+' without rule one')).text,/in common • wednesday/);
  assert.equal((await p.ask('can rules one, two and two pass together')).ok,false);
});
test('clock gaps are reported without inferring a time zone',async()=>{
  const p=await review(['Only trade between 08:00 and 12:00.','Buy when the candle closes bullish.']);
  assert.match((await p.ask(joint)).text,/needs a time zone/);
});
