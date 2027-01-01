import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,checkStrategyConditions}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const high='If price closes above the 08:00-09:00 London high, mark demand';
const low='If close below the 08:00-09:00 UTC low, mark supply';
function evaluate(text,bars){
 const result=compile(text);
 assert.ok(result.command,result.unresolved.join());
 assert.ok(result.conditions?.length);
 return checkStrategyConditions(result.conditions,bars,core,undefined,'15m');
}

// Fifteen-minute opens. Two preceding bars, a full range, the trigger, then the live bar.
function fixture(utc='2026-01-12T08:00',close=116,count=4){
 const start=Date.parse(utc+'Z')/1000;
 const bars=Array.from({length:count+4},(_,i)=>({
  time:start+(i-2)*900,open:100,high:105,low:95,close:100
 }));
 Object.assign(bars[1],{high:130,low:70});
 bars[2].high=115;
 bars[count+1].low=85;
 Object.assign(bars.at(-2),{high:125,low:75,close});
 Object.assign(bars.at(-1),{high:140,low:60,close:close>100?65:135});
 return bars;
}


const setup='Mark the first retest of the 08:00-09:00 UTC high';
function after(...rows){
 const bars=fixture();
 bars.splice(-2,1,...rows.map(([low,high,close])=>({low,high,close,open:close})));
 bars.forEach((b,i)=>b.time=bars[0].time+i*900);
 return bars;
}
const up=[110,120,119],touch=[115,121,117],fail=[111,119,114];
test('only a later closed retest may draw the broken session high',()=>{
 for(const [rows,want] of [[[up],false],[[up,touch],true],[[up,[116,118,117]],false],[[up,fail],false],[[up,touch,touch],false],[[up,fail,up,touch],false]]){
  assert.equal(evaluate(setup,after(...rows)).pass,want);
 }
 assert.equal(evaluate(setup.replace('first ',''),after(up,touch,touch)).pass,true);
});
test('low retests mirror highs and reject missing coverage',()=>{
 const q='If first retest of the 08:00-09:00 UTC low, mark the broken level';
 const bars=after([80,92,83],[79,85,81]);
 assert.equal(evaluate(q,bars).pass,true);
 bars.splice(3,1);
 assert.equal(evaluate(q,bars),null);
});
test('history marks only the first successful touch and ignores live prices',async()=>{
 const bars=after(up,touch,touch);
 const result=await window.AureumCompanionLibrary.strategyHistory(compile(setup),'15m',bars,core,async()=>null,50);
 assert.deepEqual(Array.from(result.rows.slice(-3),r=>r.status),['miss','match','miss']);
});
