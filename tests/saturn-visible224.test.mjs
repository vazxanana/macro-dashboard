import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'},{market:'es',frame:'1h'},{market:'btc',frame:'5m'}];
const grid=(count=2,activeChart=1)=>({panels:panels.slice(0,count),activeChart});
const request=q=>tasks.visibleRoutineRequest(q);
const plan=(q,command,snapshot)=>tasks.visibleRoutineIntent(q,command,snapshot);
const all='run London on all open charts',both='run chart routine London on both';
const mixed='add EMA 20 then draw purple Fibonacci then draw a blue box';
const drawing='draw a blue box';

test('spoken visible-panel scopes are normalised while retaining the saved name',()=>{
 for(const [q,scope] of [[all,'all'],[both,'both'],['apply my chart routine London on all visible panels','all'],
  ['run London on the other chart','other'],['run London on panel 2','panel 2'],
  ['run London on the second chart','panel 2'],['run London on the active chart','active']])
  assert.deepEqual(request(q),{name:'London',scope},q);
});

test('shared indicators run once and each visible chart receives the drawings in order',()=>{
 for(const count of [2,3,4]){
  const snapshot=grid(count,count),original=structuredClone(snapshot);
  const expected=tasks.chartPanelFollowup('add EMA 20 on all then draw purple Fibonacci on all then draw a blue box on all',snapshot);
  assert.equal(expected.panelSteps.length,1+count*2);
  assert.deepEqual(plan(all,mixed,snapshot),expected);
  if(count===2)assert.deepEqual(plan(both,mixed,snapshot),expected);
  else assert.equal(plan(both,mixed,snapshot),null);
  assert.deepEqual(snapshot,original);
 }
});

test('specific and relative scopes affect only the selected drawing panel and reject shared studies',()=>{
 for(const [scope,snapshot,index] of [['the other chart',grid(2,2),0],['the other chart',grid(),1],
  ['the active chart',grid(3,3),2],['panel 2',grid(4),1],['the fourth chart',grid(4),3]]){
  const q='run London on '+scope;
  const result=plan(q,drawing,snapshot);
  assert.deepEqual(result.panelSteps,[{index,drawing}],scope);
  assert.deepEqual(result.panels.map(p=>p.drawings),snapshot.panels.map((_,i)=>i===index?[drawing]:[]));
  assert.equal(plan(q,mixed,snapshot),null,scope);
 }
 assert.equal(plan('run London on the other chart',drawing,grid(3)),null);
 assert.equal(plan('run London on panel 4',drawing,grid(3)),null);
});

test('stale active indexes and malformed or duplicated panels cannot resolve',()=>{
 for(const snapshot of [null,{},grid(1),grid(2,0),grid(2,3),grid(3,1.5),
  {activeChart:1,panels:[...panels,{market:'ym',frame:'1h'}]},
  {activeChart:1,panels:[panels[0],panels[0]]},
  {activeChart:1,panels:[panels[0],{market:'nq',frame:'invalid'}]},
  {activeChart:1,panels:[panels[0],null]}])
  assert.equal(plan(all,drawing,snapshot),null,JSON.stringify(snapshot));
});

test('reject unsafe or mixed requests and unsupported or over-budget stored commands',()=>{
 for(const q of ['run London','run chart routine London on Gold 1h','buy gold on both',
  'do not '+all,all+' then place a trade','run London and sell NQ on both','delete London on all visible charts']){
  assert.equal(request(q),null,q);
  assert.equal(plan(q,drawing,grid()),null,q);
 }
 for(const command of ['remove my drawings','draw a box then buy gold','add my saved script Alpha',
  'open Gold and draw a box',mixed+' then draw a trend line'])
  assert.equal(plan(all,command,grid(4)),null,command);
});
