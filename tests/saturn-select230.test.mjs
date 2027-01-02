import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'}];
const source=['draw purple fibonacci','draw a blue box over the last 40 candles','mark supply and demand'];
const select=(q,drawings=source)=>tasks.selectedPanelDrawings(q,panels,0,drawings);
function rejected(q,drawings){
 const result=select(q,drawings);
 assert.ok(typeof result?.error==='string'&&result.error.trim(),q);
 assert.ok(!Object.hasOwn(result,'drawings')&&!Object.hasOwn(result,'indices'),q);
}

test('copy a specific drawing with optional recolouring while preserving the original lookback',()=>{
 const before=source.slice();
 assert.deepEqual(select('copy only the Fibonacci to Nasdaq in green'),{indices:[1],drawings:['draw green fibonacci']});
 assert.deepEqual(select('copy just the box to panel 2'),{indices:[1],drawings:[source[1]]});
 assert.deepEqual(select('copy the box and Fibonacci to NQ in teal'),{
  indices:[1],drawings:['draw teal fibonacci','draw a teal box over the last 40 candles']
 });
 assert.deepEqual(source,before);
});

test('recolouring all copied drawings leaves the source untouched, including compound zones',()=>{
 const before=source.slice();
 for(const [q,colour] of [['same on the other chart in green','green'],['do the same on Nasdaq but make it red','red']]){
  assert.deepEqual(select(q),{indices:[1],drawings:[
   'draw '+colour+' fibonacci','draw a '+colour+' box over the last 40 candles','mark '+colour+' supply and demand'
  ]});
 }
 assert.deepEqual(source,before);
});

test('singular requests cannot silently pick one of two matches, plural requests preserve order',()=>{
 const drawings=[...source,'draw a box over the last 20 candles'];
 rejected('copy just the box to panel 2',drawings);
 assert.deepEqual(select('copy the boxes to NQ',drawings),{indices:[1],drawings:[drawings[1],drawings[3]]});
});

test('missing or ambiguous marks and invalid destinations cannot produce a partial copy',()=>{
 for(const q of ['copy only the trend line to NQ','copy the box and trend line to NQ',
  'copy only the Fibonacci to Bitcoin','copy just the box to panel 3','copy just the box to Gold'])
  rejected(q);
});

test('plain repeats stay on their own route and unsafe requests cannot copy marks',()=>{
 for(const q of ['do the same on NQ','same on the other chart','draw a blue box',
  'do not copy the box to NQ','copy only the Fibonacci to Nasdaq in green?',
  'copy the box to NQ then buy gold','same on the other chart in green and cancel orders',
  'copy the box to panel 2 then close positions'])
  assert.equal(select(q),null,q);
});
