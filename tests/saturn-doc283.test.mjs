import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,strategyHistory}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const start=Date.UTC(2026,0,12)/1000;
const bar=(time,close=10)=>({time,close,open:10,high:Math.max(close,11),low:Math.min(close,9)});
const series=values=>values.map((v,i)=>bar(start+i*900,v));
const simple=compile('If close above 11, mark demand');
const higher=compile('Condition: H4 close above 11 and H4 close below 20\nMark demand');
const history=(doc,bars,load=async()=>null,limit,signal)=>strategyHistory(doc,'15m',bars,core,load,limit,signal);
const statuses=result=>Array.from(result.rows,row=>row.status);

test('history uses each next opening as the decision boundary and ignores live and future prices',async()=>{
 const bars=series([10,12,10,13,8,99]);
 const result=await history(simple,bars);
 assert.deepEqual(statuses(result),['unknown','match','miss','match','miss']);
 assert.deepEqual(Array.from(result.rows,r=>r.time),bars.slice(1).map(b=>b.time));
 for(const row of result.rows){
  assert.equal(typeof row.label,'string');
  assert.equal(typeof row.reason,'string');
 }
 assert.equal(result.rows[1].label,'Setup');
 assert.match(result.rows[1].reason,/close above 11.*12 vs 11/);
 assert.match(result.rows[2].reason,/close above 11.*10 vs 11/);
 bars.at(-1).close=10;
 assert.deepEqual(await history(simple,bars),result);
 const prefix=await history(simple,bars.slice(0,4));
 assert.deepEqual(prefix.rows,result.rows.slice(0,3));
});

test('default and requested limits select the most recent chronological decisions, capped at 100',async()=>{
 const bars=series(Array(155).fill(10));
 for(const [limit,count] of [[undefined,50],[7,7],[100,100],[250,100]]){
  const {rows}=await history(simple,bars,undefined,limit);
  assert.equal(rows.length,count);
  assert.deepEqual(Array.from(rows,r=>r.time),bars.slice(-count).map(b=>b.time));
 }
});

test('higher timeframe is loaded once and appears only after its candle closes',async()=>{
 const calls=[];
 const bars=series(Array(34).fill(10));
 const h4=[10,10,10,12,9,15].map((n,i)=>bar(start+(i-3)*14400,n));
 const result=await history(higher,bars,async tf=>{calls.push(tf);return h4;});
 assert.deepEqual(calls,['4h']);
 for(const row of result.rows.slice(1)){
  const elapsed=row.time-start;
  assert.equal(row.status,elapsed>=14400&&elapsed<28800?'match':'miss',String(elapsed));
 }
 const missing=await history(higher,bars);
 assert.ok(missing.rows.every(r=>r.status==='unknown'));
});

test('multiple matching setups are conflicts and individual matches retain their labels',async()=>{
 const doc=compile('Setup,Condition,Action\nLondon,close above 9,Mark demand\nNew York,close below 12,Mark supply');
 const result=await history(doc,series([10,8,10,13,10]));
 assert.deepEqual(statuses(result),['unknown','match','conflict','match']);
 assert.equal(result.rows[1].label,'New York');
 assert.equal(result.rows[3].label,'London');
 assert.ok(result.rows[2].reason);
});

test('short indicator history stays unknown and invalid inputs never produce a history',async()=>{
 const bars=series([10,12,15,13]);
 const result=await history(compile('If close above EMA 200, mark demand'),bars);
 assert.deepEqual(statuses(result),['unknown','unknown','unknown']);
 assert.equal(await history(simple,series([10])),null);
 assert.equal(await history(simple,[]),null);
 assert.equal(await history(compile('Buy gold'),bars),null);
 assert.equal(await history(null,bars),null);
 bars[2].time=bars[1].time;
 assert.equal(await history(simple,bars),null);
});

test('abort before or during a higher-frame fetch returns no partial decisions',async()=>{
 const bars=series([10,12,15,13]);
 for(const before of [true,false]){
  const controller=new AbortController();
  if(before)controller.abort();
  let calls=0;
  const load=async()=>{calls++;controller.abort();return [];};
  assert.equal(await history(higher,bars,load,50,controller.signal),null);
  assert.equal(calls,before?0:1);
 }
});
