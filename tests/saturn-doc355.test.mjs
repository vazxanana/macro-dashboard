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
const prices=[10,11,15,12,10,7,10,12,19,20,17,5];
const candles=(values=prices)=>values.map((close,i)=>({time:1700000000+900*i,open:close,close,high:close+1,low:close-1}));
const first=compile('Mark demand on the first retest of the broken A level over 10 bars.');
const check=(doc,data)=>checkStrategyConditions(doc.conditions,data,core,null,'15m');
test('the confirmed A level must break before the touch and close above it',()=>{
 assert.equal(first.command,'Mark demand');
 const result=check(first,candles());
 assert.equal(result.pass,true);
 assert.equal(result.results[0].level,16);
 assert.equal(result.results[0].breakoutTime,1700000000+8*900);
 for(const close of [16,15,18]){
  const sample=candles();sample[10]=candles([...prices.slice(0,10),close])[10];
  assert.equal(check(first,sample).pass,false);
 }
 const wick=candles([10,11,15,12,10,7,10,12,15,14,17,5]);wick[8].high=20;
 assert.equal(check(first,wick).pass,false);
});
test('V retests hold below the broken low, ignoring live prices',()=>{
 const doc=compile('If first retest of the last confirmed V low over 10 candles, mark supply.');
 const data=candles(prices.map(v=>50-v));
 assert.equal(check(doc,data).pass,true);
 data.at(-1).close=9999;
 assert.equal(check(doc,data).pass,true);
 data[10].high=33.99;
 assert.equal(check(doc,data).pass,false);
});
test('a failed touch consumes the first chance, while ordinary retests can rearm',()=>{
 const data=candles([10,11,15,12,10,7,19,16,18,20,17,5]);
 assert.equal(check(first,data).pass,false);
 const any=compile('Mark demand on a retest of the last swing high over 10 bars.');
 assert.equal(check(any,data).pass,true);
});
test('the window counts closed bars since the breakout and rejects an expired return',()=>{
 for(const n of [1,2]){
  const doc=compile('If first retest of the broken A high over 10 bars within '+n+' bars after the breakout, mark demand.');
  assert.equal(check(doc,candles()).pass,n===2);
 }
});
test('another pivot without a break does not replace the broken level',async()=>{
 const data=candles([10,11,15,12,10,20,26,24,23,22,17,5]);
 const result=check(first,data);
 assert.equal(result.pass,true);
 assert.equal(result.results[0].level,16);
 const history=await strategyHistory(first,'15m',data,core,null,1,null,false,null,true);
 assert.match(history.rows[0].reason,/breakout .*level 16 .*low 16 .*close 17/);
 data[7].live=true;
 assert.equal(check(first,data),null);
});

test('a pivot confirmed immediately before the trigger cannot already have a breakout',()=>{
 const data=candles([7,8,9,10,11,12,13,16,14,13,18,19]);
 const result=check(first,data);
 assert.equal(result.pass,false);
 assert.match(result.results[0].excluded,/no earlier breakout/);
});
