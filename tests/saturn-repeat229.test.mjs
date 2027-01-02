import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'}];
const four=[...panels,{market:'xau',frame:'15m'},{market:'es',frame:'5m'}];
const repeat=(q,source=0,targets=panels)=>tasks.repeatPanelDrawings(q,targets,source);
function unavailable(q,source,targets){
 const result=repeat(q,source,targets);
 assert.ok(typeof result?.error==='string'&&result.error.trim(),q);
 assert.equal(Object.hasOwn(result,'indices'),false,q);
}

test('market names, aliases, symbols and panel numbers select the destination, never the source',()=>{
 for(const q of ['do the same on Nasdaq','do the same on NQ','do that on panel 2'])
  assert.deepEqual(repeat(q),{indices:[1]},q);
 assert.deepEqual(repeat('repeat those drawings on Gold 1h',1),{indices:[0]});
 assert.deepEqual(repeat('same on the other chart',0),{indices:[1]});
 assert.deepEqual(repeat('same on the other chart',1),{indices:[0]});
});

test('all other charts keep panel order, omit the source and do not mutate the snapshot',()=>{
 const before=structuredClone(four);
 assert.deepEqual(repeat('draw the same on all other charts',1,four),{indices:[0,2,3]});
 assert.deepEqual(repeat('draw the same on all other charts',3,four),{indices:[0,1,2]});
 assert.deepEqual(four,before);
});

test('use the exact interval when a market appears more than once',()=>{
 unavailable('do the same on Gold',1,four);
 assert.deepEqual(repeat('repeat those drawings on Gold 1h',1,four),{indices:[0]});
 assert.deepEqual(repeat('repeat those drawings on Gold 15m',1,four),{indices:[2]});
 unavailable('repeat those drawings on Gold 4h',1,four);
});

test('unavailable, ambiguous, identical and stale destinations cannot produce any copy targets',()=>{
 unavailable('same on the other chart',1,four);
 unavailable('draw the same on all other charts',0,[panels[0]]);
 unavailable('do the same on Bitcoin',0);
 unavailable('do that on panel 3',0);
 unavailable('do that on panel 2',1);
 unavailable('repeat those drawings on Gold 1h',0);
 unavailable('do the same on NQ',2);
 unavailable('do the same on NQ',-1);
});

test('unrelated, negated and mixed requests cannot repeat drawings',()=>{
 for(const q of ['draw a box on Gold','do the same','repeat the trade on NQ','do not do the same on NQ',
  'do that on panel 2?','do the same on Nasdaq then buy gold','repeat those drawings on Gold and sell NQ',
  'same on the other chart and cancel orders','draw the same on all other charts then clear all drawings'])
  assert.equal(repeat(q),null,q);
});
