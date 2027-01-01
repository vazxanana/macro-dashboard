import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import P from '../assets/saturn-planner.js';

const fixture=readFileSync(new URL('./saturn-v131-conversation.test.mjs',import.meta.url),'utf8');
const page=Function('P','assert',fixture.slice(fixture.indexOf('const H='),fixture.indexOf('const full='))+'\nreturn page;')(P,assert);
async function draft(change=()=>{}){
  const end=Date.UTC(2026,1,11,15)/1000;
  const bars=Array.from({length:61},(_,i)=>({time:end-(60-i)*3600,open:100,close:100,high:101,low:99}));
  bars[50].high=110;bars[52].low=90;bars[53].high=110;
  Object.assign(bars[57],{high:112});
  Object.assign(bars[58],{high:115,close:114});
  bars[60].high=500;
  change(bars);
  const p=page({bars});
  await P.propose(p.env,{items:[{kind:'ma',type:'ema',n:10},{kind:'range',n:8,skipBars:3}]});
  return p;
}
test('inspect recorded wick touches, closes outside, and re-entry without applying',async()=>{
  const p=await draft();
  const q='what happened after the box in step two?';
  assert.equal(P.ownsReview(q,p.env),true);
  const s=await p.ok(q);
  assert.match(s,/High 110.*2 touches/);
  assert.match(s,/1 above, 0 below, 2 inside/);
  assert.match(s,/Wick beyond an edge with close inside • 1/);
  assert.match(s,/First outside close 114.*above.*First close back inside 100/);
  assert.deepEqual(p.log,[]);
});
test('tightest cover resolves tied wicks, retaining the original until an explicit revision',async()=>{
  const p=await draft();
  assert.match(await p.ok('preview tighten the box in step two'),/2 shared, 6 removed/);
  assert.match(await p.ok('inspect box step two'),/8 closed candles/);
  await p.ok('fit box step 2 to the shortest span');
  assert.match(await p.ok('inspect box step 2'),/2 closed candles/);
  assert.deepEqual(p.log,[]);
});
test('directional fits respect time order and reject a revised source',async()=>{
  const p=await draft();
  assert.match(await p.ok('preview fit box step two to largest rise'),/Ordered wicks 90.*110/);
  assert.match(await p.ok('preview fit box step two to largest fall'),/Ordered wicks 110.*90/);
  p.all[50].high=111;
  assert.match((await p.say('fit box step two to largest fall')).text,/candles changed/);
  assert.deepEqual(p.log,[]);
});
test('coincident extremes preserve minimum box span without inferring wick order',async()=>{
  const p=await draft(b=>Object.assign(b[55],{high:120,low:80}));
  assert.match(await p.ok('preview tighten box step 2'),/share one candle.*2 shared/);
  assert.match((await p.say('preview fit box step 2 to first extremes')).text,/share one candle.*unchanged/);
});
