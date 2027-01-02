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
const values=[10,11,15,12,13,14,13,12,11,10,21,90];
test('A highs require two closed bars on each side before the trigger, ignore the live bar',()=>{
 const doc=compile('If close above the last confirmed A level over 10 bars, mark demand.');
 assert.equal(doc.command,'mark demand');
 const result=evaluate(doc,values);
 assert.equal(result.pass,true);
 assert.deepEqual([...result.results[0].observed],[21,19]);
 assert.equal(result.results[0].pivotTime,1700000000+5*900);
 assert.equal(evaluate(doc,[...values.slice(0,10),19,99]).pass,false);
 assert.equal(evaluate(doc,values.slice(1)),null);
});
test('V levels are symmetric and do not use unconfirmed newer lows',()=>{
 const doc=compile('If price closes below the latest V-shaped swing low in the previous 10 candles, mark supply.');
 const v=values.map(x=>50-x);
 v[8]=31;
 assert.equal(evaluate(doc,v).pass,true);
 assert.equal(evaluate(doc,v).results[0].observed[1],31);
});
test('a tie is not a swing, and incomplete candles or unsupported horizons cannot run',()=>{
 const doc=compile('If close above the swing high over 10 bars, mark demand.');
 assert.equal(evaluate(doc,[10,11,15,15,12,11,10,9,8,7,22,28]),null);
 const sample=bars(values);sample[3].complete=false;
 assert.equal(checkStrategyConditions(doc.conditions,sample,core,null,'15m'),null);
 for(const condition of ['close above V level','close below A level','close above A level over 301 bars']){
  const result=compile('If '+condition+', mark demand.');
  assert.ok(result.unresolved.length||result.missingTerms?.length);
 }
});
test('first close excludes a previous break and does not report a false distance',async()=>{
 const doc=compile('Mark demand on the first close above the last A high over 10 candles.');
 assert.equal(doc.command,'Mark demand');
 const trigger=[10,11,15,12,11,10,9,21,22,23,24,25];
 const result=await strategyHistory(doc,'15m',bars(trigger),core,null,1,null,false,null,true);
 assert.equal(result.rows[0].status,'miss');
 assert.match(result.rows[0].reason,/earlier close/);
 assert.equal(result.rows[0].nearEvidence[0].distance,undefined);
});
test('verified misses retain the observed distance and multi-frame checks use the requested series',async()=>{
 const doc=compile('If H4 close above the latest A swing high over 10 bars, mark demand.');
 assert.equal(doc.conditions[0].frame,'4h');
 const higher=bars([...values.slice(0,10),18,99],14400);
 const base=bars([8,9,10]).map((b,i)=>({...b,time:higher.at(-1).time-(2-i)*900}));
 const result=await strategyHistory(doc,'15m',base,core,async tf=>tf==='4h'?higher:null,1,null,false,null,true);
 assert.equal(result.rows[0].nearEvidence[0].distance,1);
});
