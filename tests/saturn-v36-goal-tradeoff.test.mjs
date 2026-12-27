import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {goalTradeoff}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const stops=[{market:'xau',frame:'1h',matches:2,urgent:1},{market:'xag',frame:'30m',matches:3,urgent:2},{market:'xau',frame:'4h',matches:1,urgent:0}];
const choice={indices:[0,2],urgent:1,matches:3,plan:{cost:2}};
test('Goal tradeoff shows covered versus total goals and due counts plus omitted market intervals',()=>{
 const reply=goalTradeoff(stops,choice,4);
 assert.match(reply,/covers 3 of 6 linked goals, including 1 of 3 due.*additions needed, 2 of 4.*charts left out, silver 30m.*do not mark goals complete/i);
 assert.doesNotMatch(reply,/gold/i);
});
test('Goal tradeoff handles full coverage without edits',()=>{
 const reply=goalTradeoff(stops,{indices:[2,0,1],urgent:3,matches:6,plan:{cost:0}},0);
 assert.match(reply,/6 of 6.*3 of 3 due.*0 of 0.*left out, none/i);
});
test('Goal tradeoff rejects unsafe fields and omits private metadata',()=>{
 const secret='private detail';
 const list=stops.map(s=>({...s,title:secret}));
 assert.equal(goalTradeoff(list,{...choice,name:secret},4),goalTradeoff(stops,choice,4));
 for(const field of ['market','frame','urgent','matches']){
  const altered=list.map((s,i)=>i===1?{...s,[field]:secret}:s);
  assert.doesNotMatch(goalTradeoff(altered,choice,4),/private detail/i);
 }
 assert.doesNotMatch(goalTradeoff(stops,{...choice,plan:{cost:secret}},4),/private detail/i);
});
