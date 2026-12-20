import {test} from 'node:test';
import assert from 'node:assert/strict';
import {context} from './daily-context.mjs';

const day = 86400;
const bars = Array.from({length:30},(_,i)=>({
  time:day*i,open:100+i,high:102+i,low:99+i,close:101+i
}));
test('No incomplete or future session affects a decision',()=>{
  const at = 25*day+3600;
  const edited = bars.map((b,i)=>i<25?b:{...b,close:10,low:9});
  assert.deepEqual(context(bars,at,1),context(edited,at,1));
  assert.equal(context(edited,26*day,1).chaseStreak,false);
});
test('Three rising closes oppose only a short',()=>{
  assert.equal(context(bars,25*day,-1).fightStreak,true);
  assert.equal(context(bars,25*day,1).fightStreak,false);
});
test('Insufficient and stale daily history fail closed',()=>{
  assert.throws(()=>context(bars,5*day,1));
  assert.throws(()=>context(bars,40*day,1));
});
