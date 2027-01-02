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
const evaluate=(doc,values)=>checkStrategyConditions(doc.conditions,bars(values),core,null,'15m');
for(const n of [2,3,4,5]){
 test(n+' strictly consecutive closes, excluding the current candle',()=>{
  const doc=compile('Wait for '+n+' consecutive candles to close above 100 before marking demand.');
  assert.equal(doc.command,'mark demand');
  const good=Array(n).fill(110);
  assert.equal(evaluate(doc,[90,...good,60]).pass,true);
  for(let i=0;i<n;i++){
   const interrupted=good.slice();interrupted[i]=100;
   assert.equal(evaluate(doc,[110,...interrupted,120]).pass,false);
  }
  assert.equal(evaluate(doc,good),null);
 });
}
test('the average is calculated at each close, with full warmup',()=>{
 const doc=compile('If two successive candles close above the 3-period simple moving average, add EMA 20.');
 assert.equal(evaluate(doc,[80,95,160]),null);
 const signal=evaluate(doc,[80,80,95,155,30]);
 assert.equal(signal.pass,true);
 assert.equal(JSON.stringify(signal.results[0].observations),'[[95,85],[155,110]]');
});
test('a gap or unclosed timestamp cannot count as confirmation',()=>{
 const doc=compile('Only mark supply after three candles close below 100.');
 for(const change of [c=>c.splice(2,1),c=>c[2].complete=false,c=>c[3].live=true]){
  const candles=bars([80,90,95,92,85]);
  change(candles);
  assert.equal(checkStrategyConditions(doc.conditions,candles,core,null,'15m'),null);
 }
});
test('two H4 closes use only H4 evidence',()=>{
 const doc=compile('Wait for two consecutive H4 candles to close above the 20 EMA before marking demand.');
 const feed=bars([...Array(25).fill(100),110,120,65],14400);
 const check=()=>checkStrategyConditions(doc.conditions,bars([5,4,3]),core,new Map([['4h',feed]]),'15m');
 assert.equal(check().pass,true);
 feed.at(-3).close=90;
 assert.equal(check().pass,false);
});
test('history explains every comparison and never uses future prices',async()=>{
 const doc=compile('Only add RSI 14 after three candles close below 100.');
 const {rows}=await strategyHistory(doc,'15m',bars([120,110,95,92,91,101,90]),core,async()=>null,2);
 assert.equal(rows.filter(r=>r.status==='match').length,1);
 assert.match(rows.find(r=>r.status==='match').reason,/95 vs 100 → 92 vs 100 → 91 vs 100/);
});
for(const unsafe of ['six','0','2.5','2 or 3','at least 3 of 5']){
 test('unsupported sequence stays unresolved: '+unsafe,()=>{
  const doc=compile('Wait for '+unsafe+' candles to close above 100 before marking demand.');
  assert.equal(doc.command,null);
  assert.ok(doc.unresolved.length);
 });
}
test('previous highs must also come from consecutive candles',()=>{
 const doc=compile('Wait for two candles to close above the previous high before marking demand.');
 const feed=bars([90,100,110,120]);
 const check=()=>checkStrategyConditions(doc.conditions,feed,core,null,'15m');
 assert.equal(check().pass,true);
 feed[0].time-=900;
 assert.equal(check(),null);
});
