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
test('request a bounded event line before approval and reuse the recorded closes',async()=>{
 const p=await draft();
 const cmd='draw a line from the first breakout to its return after box step two';
 assert.equal(P.ownsReview(cmd,p.env),true);
 assert.match(await p.ok('preview '+cmd),/114.00.*100.00.*Preview unchanged/);
 await p.ok(cmd);
 assert.deepEqual(p.log,[]);
 await p.ok('approve');
 const shapes=p.log.filter(x=>x.do==='shapes').flatMap(x=>x.add);
 const line=shapes.find(x=>x.type==='t');
 assert.deepEqual([line.t1,line.p1,line.t2,line.p2,line.ext],[p.all[58].time,114,p.all[59].time,100,false]);
 assert.equal(shapes.filter(x=>x.type==='r').length,1);
});
test('replace or clear a label without widening the initial box',async()=>{
 const p=await draft();
 await p.ok('mark the first return after box step two');
 await p.ok('clear event markup from box step 2');
 await p.ok('undo');
 await p.ok('approve');
 const label=p.log.flatMap(x=>x.add||[]).find(x=>x.type==='x');
 assert.equal(label.t1,p.all[59].time);
 assert.equal(label.p1,100);
});
test('handle opposite-side cycles and distinguish open and returned breaks',async()=>{
 const p=await draft(b=>Object.assign(b[57],{close:82,low:78}));
 assert.match((await p.say('preview connect first breakdown to return after box step two')).text,/No confirmed return/);
 assert.match(await p.ok('preview connect first breakdown to next breakout after box step two using highs'),/high line.*112.00.*115.00/);
 assert.deepEqual(p.log,[]);
});
test('do not attach a stale event label when its candle no longer breaks',async()=>{
 const p=await draft();
 await p.ok('label the strongest breakout after box step 2');
 p.all[58].close=100;
 assert.equal((await p.say('approve')).ok,false);
 assert.deepEqual(p.log,[]);
});
