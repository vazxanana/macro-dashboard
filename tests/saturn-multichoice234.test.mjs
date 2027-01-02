import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'},{market:'btc',frame:'5m'},{market:'es',frame:'1h'}];
const sources=[
 {source:1,drawings:['draw a blue box','draw purple fibonacci','mark supply and demand','mark support and resistance']},
 {source:2,drawings:['draw a red box','draw green fibonacci','mark supply and demand','mark support and resistance']}
];
const parse=q=>tasks.sourcedPanelDrawings(q,panels,sources);
const query='copy the box to Gold in teal and the Fibonacci to ES in orange';

function ask(result,position,subject){
 assert.ok(result?.error);
 assert.equal(Object.hasOwn(result,'steps'),false);
 assert.equal(result.position,position);
 assert.equal(result.subject,subject);
 assert.deepEqual(result.choices.map(c=>c.source).sort(),[1,2]);
}
function choose(result,source){
 const reply=tasks.drawingSourceReply('panel '+(source+1),panels,result.choices);
 assert.ok(reply?.command);
 return parse(reply.command);
}
function impossible(q){
 const result=parse(q);
 assert.ok(result?.error,q);
 assert.equal(Object.hasOwn(result,'steps'),false,q);
 assert.ok(!result.choices?.length,q);
}

test('ask about one drawing at a time and preserve independent choices, destinations and colours',()=>{
 const before=structuredClone(sources);
 const first=parse(query);
 ask(first,0,'the box');
 for(const box of [1,2]){
  const second=choose(first,box);
  ask(second,1,'the fibonacci');
  for(const fib of [1,2]){
   assert.deepEqual(choose(second,fib),{steps:[
    {source:box,index:0,drawing:'draw a teal box'},
    {source:fib,index:3,drawing:'draw orange fibonacci'}
   ]});
  }
 }
 assert.deepEqual(sources,before);
});

test('skip resolved clauses and retain paired nouns while asking for the next missing source',()=>{
 const first=parse('copy the box from NQ to ES, the supply and demand zones to Gold then copy the support and resistance to ES');
 ask(first,1,'the supply and demand zones');
 const second=choose(first,2);
 ask(second,2,'the support and resistance');
 assert.deepEqual(choose(second,1),{steps:[
  {source:1,index:3,drawing:'draw a blue box'},
  {source:2,index:0,drawing:'mark supply and demand'},
  {source:1,index:3,drawing:'mark support and resistance'}
 ]});
});

test('no choice is offered when a later action cannot be completed or duplicates a destination',()=>{
 for(const suffix of [' then copy the trend line to Gold',' then copy the Fibonacci to panel 5',
  ' and the box to Gold in red',' then copy the Fibonacci from NQ to ES in blue',
  ' then copy the box from Gold to NQ',' then copy the box to ES in ultraviolet'])
  impossible(query+suffix);
});

test('an impossible ninth drawing is rejected before prompting for earlier sources',()=>{
 impossible('copy the box to all other charts then copy the Fibonacci to all other charts then copy the supply and demand zones to all other charts');
});

test('four detailed panel instructions can exceed 180 characters without accepting trailing actions',()=>{
 const grid={panels:panels.slice(0,3),activeChart:2};
 const q='draw a green box over the last 40 candles on panel 2 then draw an orange box over the last 60 candles on panel 3 then draw green Fibonacci over the last 40 candles on panel 2 then draw orange Fibonacci over the last 60 candles on panel 3';
 assert.ok(q.length>180);
 assert.deepEqual(tasks.chartPanelFollowup(q,grid).panelSteps.map(s=>s.index),[1,2,1,2]);
 assert.equal(tasks.chartPanelFollowup(q+' then cancel orders',grid),null);
 assert.equal(tasks.chartPanelFollowup(q+' then draw a box on panel 4',grid),null);
 assert.equal(tasks.chartPanelFollowup(q+' '.repeat(1500),grid),null);
});
