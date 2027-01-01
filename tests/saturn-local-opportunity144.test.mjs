import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const scan='show a trade oppurtunity';
test('a single request can include the original screenshot wording and the retest evidence',async()=>{
 const p=historyPage();
 const result=await p.ask(scan+' and explain why');
 assert.match(result.text,/Panel 1.*UTC.*Demand 5 to 8.*4 of 4.*Passed approach.*Passed touch.*Passed return.*Passed body.*Supply 12 to 15.*Failed touch/s);
 assert.match(result.text,/Forming candle excluded.*No order placed/);
 assert.deepEqual(p.layers,[]);
});
test('read-only named questions share the opportunity scanner',async()=>{
 for(const phrase of ['what trade opportunities do you see on gold','are you seeing any setups on gold',
    'anything setting up on gold H one?','scan gold for a possible trade opportunity',
    'show a trade opportunity on gold one-hour then show which checks passed']){
  const p=historyPage(),request=tasks.chartRequest(phrase,p.env);
  assert.equal(request.owns(),true,phrase);
  const result=await tasks.run(request.review(),p.env);
  assert.match(result.text,/Panel 1/,phrase);
  assert.deepEqual(p.layers,[]);
 }
});
test('voice aliases and panel-first scopes never silently change the target',async()=>{
 for(const target of ['NAS one hundred H one','Nas Dac 100 M fifteen','panel number two, NAS100 1h','gold two hours','ten minutes gold']){
  const p=historyPage(),r=tasks.chartRequest('show a trade opportunity on '+target,p.env);
  let reads=0;p.cx.bars=()=>{reads++;return p.bars;};
  assert.equal(r.owns(),true,target);
  assert.match((await tasks.run(r.review(),p.env)).text,/Select the requested chart/,target);
  assert.equal(reads,0);
 }
});
test('a stale scan cannot erase newer evidence on a different panel',async()=>{
 const p=historyPage(),old=tasks.setupReviewTurn(scan,p.env);
 p.state.activeChart=2;p.state.layout=2;
 await p.ask(scan);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.match((await p.ask('which checks passed on demand?')).text,/Demand 5 to 8/);
});
test('a criterion keeps its named side until an explicit contrast',async()=>{
 const p=historyPage();
 await p.ask(scan);
 assert.match((await p.ask('what is still missing for supply?')).text,/Supply 12 to 15.*Failed touch/s);
 const one=await p.ask('explain the body check');
 assert.match(one.text,/Supply 12 to 15.*Failed body/s);
 assert.doesNotMatch(one.text,/Failed touch/);
 const contrast=await p.ask('which checks passed on the other side?');
 assert.match(contrast.text,/Demand 5 to 8.*Passed touch/s);
 assert.deepEqual(p.layers,[]);
});
test('a completed touch on the edge differs from an overshoot and a forming wick',async()=>{
 for(const [low,message] of [[5,/touched the boundary/],[4,/went through the far edge/]]){
  const p=historyPage();p.bars[199].low=low;p.bars[200].low=1;
  await p.ask(scan);
  assert.match((await p.ask('explain the touch check on demand')).text,message);
 }
});
test('reject a stale side reply and an altered closed candle',async()=>{
 const p=historyPage();
 await p.ask(scan);
 const old=tasks.setupReviewTurn('what passed on demand',p.env);
 await p.ask('what failed on supply');
 assert.equal((await tasks.run(old,p.env)).ok,false);
 p.bars[199].close=9;
 assert.equal((await p.ask('what passed on demand')).ok,false);
});
test('qualifying a request cannot admit trading, drawing or unrelated intent',()=>{
 for(const q of ['show a trade opportunity then buy and explain why','do not show a setup and explain why',
  'find a job opportunity on gold and explain why','show a setup then draw and show the checks',
  'scan gold for possible opportunities then sell']){
  const p=historyPage();
  assert.notEqual(tasks.chartRequest(q,p.env).review()?.[0]?.kind,'setup',q);
 }
});
