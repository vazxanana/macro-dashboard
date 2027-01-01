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

const {strategySessionSnapshot}=window.AureumCompanionLibrary;
const signal='If price closes above the 08:00-09:00 London high, ';
test('box and levels use the original range with all post-session bars held for revalidation',()=>{
 for(const [action,kind] of [['draw the session box','box'],['mark the session high and low','range']]){
  const doc=compile(signal+action);
  assert.equal(doc.sessionDrawings[0],kind);
  assert.ok(!doc.lines.join(' ').includes('50'));
  const bars=fixture(),snap=strategySessionSnapshot(doc.conditions,bars,'15m');
  assert.equal(snap.high,115);
  assert.equal(snap.low,85);
  assert.equal(snap.from,bars[2].time);
  assert.equal(snap.to,bars.at(-2).time);
  assert.equal(snap.bars.length,5);
  assert.equal(strategySessionSnapshot(doc.conditions,fixture(undefined,115),'15m'),null);
  assert.equal(strategySessionSnapshot(doc.conditions,bars,'30m'),null);
 }
});
test('standalone session drawings are ready at the exact close with no breakout requirement',()=>{
 const doc=compile('Draw a box around the 08:00-09:00 London range\nMark the 08:00-09:00 London high and low');
 assert.ok(doc.command,doc.unresolved.join());
 assert.equal(doc.sessionDrawings.join(','),'box,range');
 const bars=fixture().slice(0,-1);
 assert.equal(checkStrategyConditions(doc.conditions,bars,core,undefined,'15m').pass,true);
 const snap=strategySessionSnapshot(doc.conditions,bars,'15m');
 assert.equal(snap.to,bars.at(-1).time);
 assert.equal(snap.high,115);
 assert.equal(snap.low,85);
 assert.equal(strategySessionSnapshot(doc.conditions,bars.slice(0,-1),'15m'),null);
});
test('no generic fallback when the reference is missing, ambiguous, unsafe or on another chart',()=>{
 for(const q of ['Draw the session box',signal+'draw the session box\nDraw the session box',
  signal+'draw the session box\nDraw a box around the 10:00-11:00 London range',
  signal+'draw the session box and buy gold','Unless close above the 08:00-09:00 London high\nMark the session high and low']){
  assert.equal(compile(q).command,null,q);
 }
 const doc=compile('If M15 close above the 08:00-09:00 London high, draw the session box');
 assert.equal(strategySessionSnapshot(doc.conditions,fixture(),'1h'),null);
});
test('table rows carry session drawing tools into the selected branch',()=>{
 const result=compile('Setup,Condition,Action\nA,close above the 08:00-09:00 London high,draw the session box\nB,close below the 08:00-09:00 London low,mark the session high and low');
 assert.equal(result.unresolved.length,0);
 assert.equal(result.branches.map(b=>b.sessionDrawings[0]).join(','),'box,range');
});
