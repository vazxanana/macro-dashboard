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
test('extend from recorded breaks and returns without counting the forming bar',async()=>{
 const p=await draft();
 const q='list breakout cycles after box step two';
 assert.equal(P.ownsReview(q,p.env),true);
 assert.match(await p.ok(q),/1 breakout cycle, 1 wick breach.*Above.*back inside/s);
 assert.match(await p.ok('preview extend box step two through the first breakout'),/8 shared, 0 removed, 2 added/);
 assert.match(await p.ok('preview extend box step two to first wick breach'),/8 shared, 0 removed, 1 added/);
 await p.ok('extend box step two until the first re-entry');
 assert.match(await p.ok('inspect box step two'),/11 closed candles.*High 115/s);
 await p.ok('undo');
 assert.match(await p.ok('inspect box step two'),/8 closed candles/);
 assert.deepEqual(p.log,[]);
});
test('separate an opposite close from a confirmed return inside',async()=>{
 const p=await draft(b=>Object.assign(b[57],{close:82,low:78}));
 assert.match(await p.ok('list breakouts after box step 2'),/2 breakout cycles.*opposite side next.*Above/s);
 assert.match((await p.say('preview fit box step 2 from the first breakdown to return')).text,/no confirmed return/);
 assert.match(await p.ok('preview move box step 2 to the strongest breakout'),/7 shared, 1 removed, 1 added/);
 assert.match(await p.ok('preview shift box step 2 to the first upside breakout'),/6 shared, 2 removed, 2 added/);
 await p.ok('fit box step 2 from breakout number 2 to re-entry');
 assert.match(await p.ok('inspect box step 2'),/2 closed candles/);
 assert.deepEqual(p.log,[]);
});
test('refuse a broken timeline or revised later candle',async()=>{
 const p=await draft(b=>b[58].time+=10);
 assert.match((await p.say('preview extend box step 2 to first return')).text,/time gap/);
 const other=await draft();
 other.all[59].close=101;
 assert.match((await other.say('extend box step 2 to first breakout')).text,/candles changed/);
 assert.deepEqual(other.log,[]);
});
test('distinguish no return from an edge close and require approval before drawing',async()=>{
 const p=await draft(b=>Object.assign(b[59],{high:117,close:116}));
 assert.match((await p.say('preview extend box step 2 to first return')).text,/No such inside return/);
 const edge=await draft(b=>Object.assign(b[59],{high:110,close:110}));
 await edge.ok('fit box step 2 from the longest breakout to the next return');
 assert.deepEqual(edge.log,[]);
 await edge.ok('approve');
 assert.equal(edge.log.filter(a=>a.do==='shapes').length,1);
});
