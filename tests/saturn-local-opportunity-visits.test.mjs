import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const scan='show a trade oppurtunity';
test('explicit chart questions use the read-only opportunity review',async()=>{
 for(const q of [scan,'Can you scan this chart for opportunities?','Do you see any opportunity on this chart?',
   'where is the trading opportunity here','show a trade opportunity for me']){
  const p=historyPage(),r=await p.ask(q);
  assert.match(r.text,/Panel 1.*UTC/);
  assert.deepEqual(p.layers,[]);
 }
 for(const q of ['scan this chart for opportunities then buy','do not show a trade opportunity','show me a job opportunity','scan their chart for opportunities'])
  assert.equal(tasks.setupReviewTurn(q,historyPage().env),null);
});
test('return visits count the first contact once and omit the forming candle',async()=>{
 const p=historyPage();
 p.bars[198].low=7;
 p.bars[200].low=1;
 await p.ask(scan);
 const report=await p.ask('show demand visit history');
 assert.match(report.text,/1 distinct return, 2 touching candles/);
 assert.match(report.text,/2 consecutive touching candles/);
 assert.match((await p.ask('why didn’t the last touch qualify')).text,/needed a bullish body/);
 assert.match((await p.ask('show the other visit history')).text,/Supply 12 to 15/);
 assert.deepEqual(p.layers,[]);
});
test('irregular intervals cannot manufacture visits or comparative winners',async()=>{
 const p=historyPage();
 p.bars[199].time+=1;
 await p.ask(scan);
 const result=await p.ask('compare return visits');
 assert.match(result.text,/count incomplete/);
 assert.doesNotMatch(result.text,/has more recorded returns|same return count/);
});
test('a closing break ends the count and never passes the first-contact rule',async()=>{
 const p=historyPage();
 Object.assign(p.bars[199],{low:3,close:4});
 await p.ask(scan);
 assert.match((await p.ask('show demand return visits')).text,/closing break ends this count/);
 assert.match((await p.ask('which visits passed')).text,/first contact — none/);
});
test('a stale visit question cannot read the replacement candle sample',async()=>{
 const p=historyPage();
 await p.ask(scan);
 const queued=tasks.setupReviewTurn('compare return visits',p.env);
 p.bars[199].high+=1;
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.deepEqual(p.layers,[]);
});
test('scoped opportunity requests stay on the read-only chart route',async()=>{
  for(const q of ['show a trade oppurtunity on gold 1h','show me a trade opportunity on the hourly chart for gold',
    'scan XAU/USD for opportunities','check gold on panel one for any trading opportunities',
    'is there a setup on panel 1 for gold?', 'Saturn, can you find me a trading opportunity on H1 gold right now?']){
    const p=historyPage();
    assert.equal(tasks.ownsRequest(q),true,q);
    const steps=tasks.setupReviewTurn(q,p.env);
    assert.equal(steps.length,1,q);
    const r=await tasks.run(steps,p.env);
    assert.match(r.text,/Panel 1.*UTC/,q);
    assert.deepEqual(p.layers,[]);
  }
});
test('a named Nasdaq chart accepts the displayed name and keeps the review for later questions',async()=>{
  const p=historyPage();p.state.market='nas100';
  assert.match((await p.ask('show a trade oppurtunity on Nasdaq 100 one hour')).text,/Panel 1.*UTC/);
  assert.match((await p.ask('show demand visit history')).text,/Demand/i);
  assert.deepEqual(p.layers,[]);
});
test('a different market, interval or panel never silently substitutes the active chart',async()=>{
  for(const q of ['show me a trade opportunity on NAS100 1h','scan gold 4h for opportunities',
    'find a trading opportunity in panel two','show an opportunity on gold or silver','show a trade opportunity on 17m']){
    const p=historyPage();let reads=0;
    p.cx.bars=()=>{reads++;return p.bars;};
    const r=await p.ask(q);
    assert.equal(r.ok,false,q);assert.equal(reads,0,q);
    assert.deepEqual(p.layers,[]);
    assert.equal(p.state.market,'xau');
  }
});
test('a queued scan does not follow the user to another active panel',async()=>{
  const p=historyPage(),steps=tasks.setupReviewTurn('scan gold for opportunities',p.env);
  p.state.activeChart=2;
  const r=await tasks.run(steps,p.env);
  assert.equal(r.ok,false);assert.match(r.text,/selected chart changed/);
});
test('scope recognition does not consume negation, employment or extra actions',()=>{
  for(const q of ['do not show me a trade opportunity on gold','show me a job opportunity on gold',
    'scan gold and buy for opportunities','show a trade opportunity on gold then sell',
    'scan panel 1 for opportunities and apply']){
    assert.equal(tasks.setupReviewTurn(q,historyPage().env),null,q);
  }
});
test('first contact and subsequent candles are separate from the forming candle',async()=>{
  const p=historyPage();
  p.bars[190].low=7;
  p.bars[200].high=98765;
  await p.ask(scan);
  const first=await p.ask('what happened after the first demand retest?');
  assert.match(first.text,/Demand visit 1 of 2.*UTC[\s\S]*After 3 closed candles/);
  const longer=await p.ask('review the next five candles after that visit');
  assert.match(longer.text,/After 5 closed candles/);
  const last=await p.ask('next visit');
  assert.match(last.text,/Demand visit 2 of 2[\s\S]*Only 0 of 5/);
  assert.doesNotMatch(last.text,/98765|No closing break/);
  assert.match((await p.ask('previous visit')).text,/Demand visit 1 of 2/);
  assert.deepEqual(p.layers,[]);
});
test('wick penetration and a closing break remain different events',async()=>{
  const p=historyPage();p.bars[190].low=4;
  Object.assign(p.bars[199],{low:3,close:4});
  await p.ask(scan);
  const r=await p.ask('explain demand visit 1 over the next 12 bars');
  assert.match(r.text,/wick reached 4[\s\S]*Closing break[\s\S]*After 9 closed candles/);
  assert.doesNotMatch(r.text,/remaining outcome is unknown/);
});
test('missing intervals, unknown visit numbers and stale requests never substitute another visit',async()=>{
  const p=historyPage();p.bars[190].low=7;
  await p.ask(scan);
  await p.ask('inspect the first demand visit');
  assert.match((await p.ask('explain demand visit 8')).text,/Choose a number/);
  const queued=tasks.setupReviewTurn('next visit',p.env);
  await p.ask('show demand visit 2');
  assert.equal((await tasks.run(queued,p.env)).ok,false);
  p.bars[196].time+=1;
  await p.ask(scan);
  assert.match((await p.ask('what happened after the last demand touch')).text,/irregular/);
  assert.deepEqual(p.layers,[]);
});
test('supply uses the upper boundary and a close exactly at the edge is not a break',async()=>{
  const p=historyPage();Object.assign(p.bars[199],{high:16,close:15});
  await p.ask(scan);
  const r=await p.ask('explain the last supply visit');
  assert.match(r.text,/Supply visit[\s\S]*wick reached 16/);
  assert.doesNotMatch(r.text,/Closing break at/);
});
test('the first and last returns use the same number of later completed candles',async()=>{
  const p=historyPage();p.bars[190].low=7;p.bars[198].low=7;
  await p.ask(scan);
  const r=await p.ask('compare the first and last demand visits after 3 bars');
  assert.match(r.text,/8 candles apart[\s\S]*After 1 closed bar each/);
  assert.deepEqual(p.layers,[]);
});
