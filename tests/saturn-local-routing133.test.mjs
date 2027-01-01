import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('a single request shares the same parsed steps but never carries them into another turn',()=>{
  const p=historyPage();
  for(const text of ['draw demand','show a trade opportunity','add EMA 20','zoom in','hello there']){
    const reader=tasks.chartRequest(text,p.env);
    assert.equal(reader.owns(),tasks.ownsRequest(text));
    assert.deepEqual(reader.basic(),tasks.plan(text));
    assert.equal(reader.basic(),reader.basic());
    if(reader.basic())assert.notEqual(reader.basic(),tasks.chartRequest(text,p.env).basic());
  }
  assert.deepEqual(p.layers,[]);
});
test('chart choice is captured only when a review is actually requested',async()=>{
  const p=historyPage(),read=p.env.chartState;
  let reads=0;
  p.env.chartState=()=>{reads++;return read();};
  const turn=tasks.chartRequest('show a trade opportunity on gold 1h',p.env);
  assert.equal(turn.owns(),true);
  assert.equal(reads,0);
  const steps=turn.setup();
  assert.equal(turn.setup(),steps);
  assert.equal(turn.review(),steps);
  assert.equal(reads,1);
  p.state.activeChart=2;
  assert.equal((await tasks.run(steps,p.env)).ok,false);
  assert.deepEqual(p.layers,[]);
});
test('an unanswered lookup does not mask evidence created in a later turn',async()=>{
  const p=historyPage();
  const initial=tasks.chartRequest('show demand visit history',p.env);
  assert.equal(initial.setup(),null);
  assert.equal(initial.setup(),null);
  const scan=tasks.chartRequest('show a trade opportunity',p.env);
  assert.ok((await tasks.run(scan.setup(),p.env)).ok);
  const later=tasks.chartRequest('show demand visit history',p.env);
  assert.match((await tasks.run(later.setup(),p.env)).text,/distinct return/);
  assert.deepEqual(p.layers,[]);
});
test('context and ownership preserve read-only drawing routes and exact clarification priority',()=>{
  const p=historyPage();
  const route=tasks.chartRequest('show a trade opportunity',p.env);
  const setup=route.setup();
  assert.equal(route.context(),setup);
  assert.equal(route.context(),route.context());
  assert.deepEqual(p.layers,[]);
});
