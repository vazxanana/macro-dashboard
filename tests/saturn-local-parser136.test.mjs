import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('ownership shares lexical work without pinning the panel before review',async()=>{
 const p=historyPage(),read=p.env.chartState;
 let reads=0;
 p.env.chartState=()=>{reads++;return read();};
 const req=tasks.chartRequest('Show a trade opportunity on gold 1h in panel two',p.env);
 assert.equal(req.owns(),true);
 assert.equal(reads,0);
 p.state.activeChart=2;p.state.layout=2;
 const chosen=req.setup();
 assert.equal(req.review(),chosen);
 assert.equal(reads,1);
 assert.match((await tasks.run(chosen,p.env)).text,/Panel 2/);
 assert.deepEqual(p.layers,[]);
});
test('a review before ownership binds its own origin even for identical phrases in separate turns',async()=>{
 const p=historyPage(),q='show a trade opportunity';
 const first=tasks.chartRequest(q,p.env),steps=first.review();
 p.state.activeChart=2;p.state.layout=2;
 const other=tasks.chartRequest(q,p.env);
 assert.ok(other.owns());assert.ok(first.owns());
 assert.notEqual(other.review()[0],steps[0]);
 assert.equal((await tasks.run(steps,p.env)).ok,false);
 assert.equal((await tasks.run(other.review(),p.env)).ok,true);
});
test('market names, aliases, explicit intervals and both target orders keep their scope',async()=>{
 for(const subject of ['nasdaq 100 4h','4h nasdaq 100','nq 4h','4h us100','S&P 500 4h','4h S&P 500']){
  const p=historyPage(),req=tasks.chartRequest('show a trade opportunity on '+subject,p.env);
  let calls=0;
  p.cx.bars=()=>{calls++;return p.bars;};
  assert.ok(req.owns(),subject);
  assert.match((await tasks.run(req.review(),p.env)).text,/Select the requested chart/,subject);
  assert.equal(calls,0);
 }
});
test('a miss does not turn a mixed or negated command into a setup',()=>{
 for(const q of ['do not show a trade opportunity','show an opportunity and sell','find a job opportunity']){
  const p=historyPage(),req=tasks.chartRequest(q,p.env);
  assert.equal(req.owns(),tasks.ownsRequest(q));
  assert.notEqual(req.review()?.[0]?.kind,'setup');
  assert.deepEqual(req.review(),tasks.setupReviewTurn(q,p.env));
 }
});
test('day combinations and standalone review routes keep their original precedence',()=>{
 for(const q of ['mark yesterday high and low, draw the latest demand zone, add EMA 20/50 and highlight crosses only when RSI 14 is above 50',
  'draw previous-day high and low','show session levels','show demand visit history','show a trade opportunity!!','show a trade opportunity on gold 1h']){
  const p=historyPage(),req=tasks.chartRequest(q,p.env);
  assert.equal(req.owns(),tasks.ownsRequest(q),q);
  assert.deepEqual(req.review(),tasks.setupReviewTurn(q,p.env),q);
  assert.deepEqual(req.basic(),tasks.plan(q),q);
 }
});
