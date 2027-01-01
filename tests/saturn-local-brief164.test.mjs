import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('informal chart questions produce a short spoken conclusion and one local chart read',async()=>{
 for(const q of ['Give me a quick chart read','what stands out here?', 'Hey Saturn, can ya take a quick look at this chart for me?',
   'anything worth watching on gold H one right now?', 'what do you see on my chart?', 'is anything shaping up here?']){
  const p=historyPage();
  let reads=0;
  p.cx.bars=()=>{reads++;return p.bars;};
  const req=tasks.chartRequest(q,p.env);
  assert.equal(req.owns(),true,q);
  const steps=req.review();
  assert.equal(req.setup(),steps);
  assert.equal(reads,0);
  const r=await tasks.run(steps,p.env);
  assert.match(r.text,/Panel 1.*Possible demand retest.*Demand 5 to 8.*4 of 4.*Supply 12 to 15.*Forming candle excluded/s,q);
  assert.equal(reads,1);
  assert.deepEqual(p.layers,[]);
 }
});
test('a side question does not offer the opposite drawing and retains its failed checks',async()=>{
 const p=historyPage();
 const r=await p.ask('how close are we to a supply retest on gold?');
 assert.match(r.text,/Supply .*low|Supply .*high/s);
 assert.doesNotMatch(r.text,/Demand 5|Possible demand retest/);
 assert.match((await p.ask("what's holding it back?")).text,/Supply 12 to 15.*Failed touch/s);
 assert.equal((await p.ask('mark that setup')).ok,false);
 assert.equal(p.layers.length,0);
});
test('restart a spoken target by field, preserving other constraints and panel capture time',async()=>{
 const p=historyPage();
 const request=tasks.chartRequest('what stands out on silver fifteen minutes, sorry I meant gold, actually one hour',p.env);
 assert.equal(request.owns(),true);
 const r=await tasks.run(request.review(),p.env);
 assert.match(r.text,/Panel 1/);
 const wrong=await p.ask('quick chart read on silver fifteen minutes, actually gold');
 assert.match(wrong.text,/15m.*Select the requested chart/);
 const queued=tasks.chartRequest('give me a quick chart read',p.env).review();
 p.state.activeChart=2;
 assert.equal((await tasks.run(queued,p.env)).ok,false);
});
test('read an explicitly selected inactive panel without pulling active prices or switching',async()=>{
 const p=historyPage(),other=historyPage();
 p.state.layout=2;
 p.env.drawingChart=s=>s.activeChart===2?other.cx:p.cx;
 p.cx.bars=()=>{throw Error('active price lookup');};
 const r=await p.ask('what stands out on panel two without switching?');
 assert.match(r.text,/Panel 2.*Demand 5 to 8.*No panel switched/s);
 assert.equal(p.state.activeChart,1);
});
test('never discard an unknown target, a negation, or an extra action during informal parsing',()=>{
 for(const q of ['what stands out on gold then buy','quick chart read on gold, actually buy silver',
  'do not give me a quick chart read','take a look at my journal','what stands out on an unknown market',
  'what do you see on gold and draw a line']){
  const p=historyPage();
  assert.notEqual(tasks.chartRequest(q,p.env).review()?.[0]?.kind,'setup',q);
 }
});
