import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,checkStrategyConditions,strategyHistory}=window.AureumCompanionLibrary;
const compile=s=>compileStrategyDocument(s,tools);
const bars=(values,step=900)=>values.map((close,i)=>({time:1700000000+step*i,close,high:close+5,low:close-5,open:close}));
const check=(doc,feed,frames)=>checkStrategyConditions(doc.conditions,feed,core,frames,'15m');
for(const mode of ['at least','exactly','at most']){
 test(mode+' three qualifying closes out of five, all 32 arrangements',()=>{
  const doc=compile('Only add RSI 14 after '+mode+' three of the last five candles close below 100.');
  assert.equal(doc.command,'add RSI 14');
  for(let mask=0;mask<32;mask++){
   const values=Array.from({length:5},(_,i)=>mask&(1<<i)?90:100);
   const hits=values.filter(x=>x<100).length;
   const result=check(doc,bars([80,...values,80]));
   assert.equal(result.pass,mode==='at least'?hits>=3:mode==='exactly'?hits===3:hits<=3);
   assert.equal(result.results[0].hits,hits);
   assert.deepEqual([...result.results[0].qualified],values.map(x=>x<100));
  }
 });
}
test('frame-specific EMA thresholds use the correct close instead of one fixed level',()=>{
 const doc=compile('Wait for at least three of the last five H4 candles to close above the 20 EMA before marking demand.');
 assert.equal(doc.command,'mark demand');
 const data=bars([...Array(30).fill(100),110,80,110,80,110,70],14400);
 const result=check(doc,bars([3,4,5]),new Map([['4h',data]]));
 assert.ok(result.pass);
 const average=core.ema(data.map(c=>c.close),20);
 assert.deepEqual(Array.from(result.results[0].observations,pair=>pair[1]),average.slice(-6,-1));
 assert.equal(check(doc,data,new Map()),null);
});
test('short feeds, skipped intervals and partial bars remain unknown even with enough hits',()=>{
 const doc=compile('If at least two of the last five closes above 1, add EMA 20.');
 for(const change of [a=>a.shift(),a=>a[2].complete=false,a=>a[1].time-=10]){
  const feed=bars([2,2,2,2,2,2]);change(feed);
  assert.equal(check(doc,feed),null);
 }
});
test('history shows which closed candles counted in chronological order',async()=>{
 const doc=compile('If at least 3 of the last 5 closes above 100, add EMA 20.');
 const {rows}=await strategyHistory(doc,'15m',bars([110,90,110,90,110,60]),core,async()=>null,1);
 assert.equal(rows[0].status,'match');
 assert.match(rows[0].reason,/3 of 5 met, oldest first: ✓ 110 vs 100 → × 90 vs 100/);
});
for(const invalid of ['at least 6 of the last 5','exactly 2 of the last 11','three of five','at most 1.5 of the last 4','at least 3 of 5','exactly -1 of the last 5']){
 test('do not guess: '+invalid,()=>{
  const doc=compile('Wait for '+invalid+' candles to close above 100 before marking demand.');
  assert.equal(doc.command,null);
  assert.ok(doc.unresolved.length);
 });
}
