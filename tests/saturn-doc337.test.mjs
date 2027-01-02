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
const compare=window.AureumCompanionLibrary.compareSetupHistory;
const plan=gate=>compile('Setup\tCondition\tDrawing\nLondon\t'+gate+'\tFibonacci');
const a=plan('close above 10'),b=plan('close below 12');
test('compare only verified closes and correctly pair gains, losses and common matches',async()=>{
 const candles=series([0,9,12,11,10,13,99]);
 const r=await compare(a,b,'15m',candles,core);
 assert.deepEqual(Array.from(r.rows,x=>x.status),['unknown','added','lost','kept','added','lost']);
 assert.deepEqual({...r.totals},{unknown:1,added:2,lost:2,kept:1,neither:0});
 assert.equal(r.revisedMatches,3);
 assert.deepEqual(Array.from(r.rows,x=>x.time),candles.slice(1).map(x=>x.time));
 const last=r.rows.at(-1);
 assert.match(last.before.reason,/13 vs 10/);
 assert.match(last.after.reason,/13 vs 12/);
 candles.at(-1).close=1;
 assert.deepEqual(await compare(a,b,'15m',candles,core),r);
});
test('an invalid baseline has no inferred gains or losses and unsafe input cannot be evaluated',async()=>{
 const bars=series([9,10,11,12]);
 const r=await compare(null,b,'15m',bars,core);
 assert.equal(r.original,false);
 assert.equal(r.revisedMatches,2);
 assert.equal(r.totals.unknown,3);
 assert.equal(r.totals.added+r.totals.lost,0);
 assert.equal(await compare(a,plan('buy now'),'15m',bars,core),null);
 bars[1].complete=false;
 assert.equal(await compare(a,b,'15m',bars,core),null);
});
test('one shared higher-timeframe snapshot and a maximum of 50 closes',async()=>{
 let reads=0;
 const load=async()=>{reads++;return null;};
 const r=await compare(plan('H4 close above 10'),plan('H4 close below 12'),'15m',series(Array(100).fill(11)),core,load);
 assert.equal(reads,1);
 assert.equal(r.rows.length,50);
 assert.equal(r.totals.unknown,50);
});
test('cancel both histories even when a shared feed is pending',async()=>{
 const controller=new AbortController();
 const h=plan('H4 close above 10');
 const r=compare(h,h,'15m',series(Array(80).fill(12)),core,()=>new Promise(()=>{}),controller.signal);
 await new Promise(resolve=>setTimeout(resolve,5));
 controller.abort();
 assert.equal(await r,null);
});
