import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'},{market:'btc',frame:'5m'},{market:'es',frame:'1h'}];
const sources=[
 {source:2,drawings:['draw a blue box over the last 40 candles']},
 {source:1,drawings:['draw a red box over the last 20 candles','draw purple fibonacci']}
];
const copy=q=>tasks.sourcedPanelDrawings(q,panels,sources);
const reply=(q,choices)=>tasks.drawingSourceReply(q,panels,choices);
function options(q){
 const result=copy(q);
 assert.ok(result?.error,q);
 assert.ok(!Object.hasOwn(result,'steps'));
 assert.ok(Array.isArray(result.choices));
 return result.choices;
}
const query='copy the box to Gold in teal';

test('each choice replays the intended destination and colour from the selected panel',()=>{
 const choices=options(query),original=structuredClone(choices);
 assert.deepEqual(choices.map(c=>c.source).sort(),[1,2]);
 for(const choice of choices){
  const candles=choice.source===2?40:20;
  assert.deepEqual(copy(choice.command),{steps:[
   {source:choice.source,index:0,drawing:'draw a teal box over the last '+candles+' candles'}
  ]});
 }
 for(const [q,source] of [['from Bitcoin',2],['panel 3',2],['from panel 3',2],['the second chart',1],
  ['from Nasdaq',1],['from NQ',1]]){
  assert.deepEqual(reply(q,choices),{command:choices.find(c=>c.source===source).command},q);
 }
 assert.deepEqual(choices,original);
});

test('a destination can exclude a source but never silently select the remaining one',()=>{
 const choices=options('copy the box to NQ');
 assert.equal(choices.length,1);
 assert.equal(choices[0].source,2);
 assert.deepEqual(reply('from Bitcoin',choices),{command:choices[0].command});
 assert.ok(reply('panel 2',choices)?.error);
});

test('resolving one ambiguous clause preserves the rest of a compound instruction in order',()=>{
 const fixed='copy the Fibonacci from NQ to ES in green';
 const fib={source:1,index:3,drawing:'draw green fibonacci'};
 const box={source:2,index:0,drawing:'draw a teal box over the last 40 candles'};
 for(const [q,steps] of [[query+' then '+fixed,[box,fib]],[fixed+' then '+query,[fib,box]]]){
  const choices=options(q);
  const selected=reply('from panel 3',choices);
  assert.deepEqual(copy(selected.command),{steps},q);
 }
});

test('a reply must identify an offered source without additional actions',()=>{
 const choices=options(query);
 for(const q of ['panel 1','from panel 4']){
  const result=reply(q,choices);
  assert.ok(result?.error,q);
  assert.equal(Object.hasOwn(result,'command'),false);
 }
 for(const q of ['show me the charts','not panel 3','from Bitcoin then buy gold',
  'panel 3 and cancel orders','from panel 3?','from NQ then draw a box'])
  assert.equal(reply(q,choices),null,q);
});
