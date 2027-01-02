import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=q=>tasks.chartRoutinePanels(q);
const expand=(q,command)=>tasks.chartRoutinePanelIntent(q,command);
const direct='run chart routine London on Gold 1h and NQ 15m';
const prefix='open Gold 1h and NQ 15m then run chart routine London on both';
const command='add EMA 20 then draw purple Fibonacci then draw a blue box';
const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'}];

test('both forms select the same named routine and ordered panels',()=>{
 for(const q of [direct,prefix])assert.deepEqual(parse(q),{name:'London',panels},q);
 assert.deepEqual(parse('run chart routine NY-1 on Gold 1h and Gold 15m'),{
  name:'NY-1',panels:[panels[0],{market:'xau',frame:'15m'}]
 });
});

test('shared indicators appear once, followed by each drawing on every panel in order',()=>{
 const expected=tasks.chartPanelsIntent('open Gold 1h and NQ 15m then add EMA 20 on both then draw purple Fibonacci on both then draw a blue box on both');
 assert.equal(expected.panelSteps.length,5);
 for(const q of [direct,prefix])assert.deepEqual(expand(q,command),expected,q);
});

test('eight expanded drawings fit on four panels, and an extra drawing rejects the whole routine',()=>{
 const q='open Gold 1h, NQ 15m, Bitcoin 5m and ES 1h then run chart routine London on all';
 const plan=expand(q,command);
 assert.equal(plan.panels.length,4);
 assert.deepEqual(plan.indicators,[{t:'ema',n:20}]);
 assert.deepEqual(plan.panelSteps.slice(1).map(step=>step.index),[0,1,2,3,0,1,2,3]);
 assert.equal(expand(q,command+' then draw a trend line'),null);
});

test('ambiguous, repeated, unknown or excessive destinations and unsafe extra actions cannot resolve',()=>{
 for(const q of ['run chart routine London on Gold 1h','run chart routine London on Gold and Gold',
  'run chart routine London on Gold and Gold 1h','run chart routine London on Gold 1h and Gold 1h',
  'run chart routine London on Gold and UnknownMarket','run chart routine London on Gold, NQ, ES, Bitcoin and YM',
  'open Gold and NQ then run chart routine London','open Gold, NQ and ES then run chart routine London on both',
  'do not '+direct,direct+' then sell gold',prefix+' and cancel orders','run chart routine London and buy NQ on Gold and ES']){
  assert.equal(parse(q),null,q);
  assert.equal(expand(q,command),null,q);
 }
});

test('stored routines must be valid current-chart commands without scripts, trades or partial steps',()=>{
 for(const saved of ['open Gold 1h and draw a box','draw a box then buy gold','add my saved script Alpha',
  'remove all drawings','draw a box then nonsense','draw a box then close all positions',
  'add EMA 10 and EMA 20 and EMA 30 and EMA 40 and EMA 50 and EMA 60 and EMA 70 then draw a box then draw Fibonacci'])
  assert.equal(expand(direct,saved),null,saved);
});
