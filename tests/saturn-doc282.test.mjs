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

const range='08:00-09:00 London';
const trigger='If close above the '+range+' high, ';
function drawing(q,kind,preview){
 const doc=compile(q);
 assert.ok(doc.command,q+' '+doc.unresolved.join());
 assert.equal(doc.unresolved.length,0,q);
 assert.deepEqual([...doc.sessionDrawings],[kind],q);
 const label=doc.lines.join(' ');
 assert.match(label,preview);
 assert.doesNotMatch(label,/50 candles/i);
 return doc;
}

test('standalone Fibonacci previews preserve the requested direction on the exact completed range',()=>{
 for(const [direction,kind,preview] of [['low to high','fibUp',/low.*high/i],['high to low','fibDown',/high.*low/i]]){
  const doc=drawing('Draw Fibonacci from '+direction+' on the '+range+' range',kind,preview);
  const bars=fixture().slice(0,-1);
  assert.equal(checkStrategyConditions(doc.conditions,bars,core,undefined,'15m').pass,true);
  const snap=strategySessionSnapshot(doc.conditions,bars,'15m');
  assert.equal(snap.high,115);
  assert.equal(snap.low,85);
  assert.equal(snap.from,bars[2].time);
  assert.equal(snap.to,bars.at(-1).time);
  assert.equal(snap.bars.length,4);
  assert.equal(strategySessionSnapshot(doc.conditions,bars.slice(0,-1),'15m'),null);
 }
});

test('a high-only or low-only session drawing does not silently add the opposite edge',()=>{
 for(const edge of ['high','low']){
  const doc=drawing('Mark the '+range+' '+edge,edge,new RegExp(edge,'i'));
  assert.doesNotMatch(doc.lines.join(' '),edge==='high'?/low/i:/high/i);
  const bars=fixture(),snapshot=strategySessionSnapshot(doc.conditions,bars,'15m');
  assert.equal(snapshot[edge],edge==='high'?115:85);
  assert.equal(snapshot.to,bars.at(-2).time);
 }
});

test('conditional marks bind only the triggering session and exclude its breakout wick from the range',()=>{
 for(const [action,kind,preview] of [
  ['mark the session high','high',/high/i],['mark the session low','low',/low/i],
  ['draw Fibonacci from low to high on the session range','fibUp',/low.*high/i],
  ['draw Fibonacci from high to low on the session range','fibDown',/high.*low/i]
 ]){
  const doc=drawing(trigger+action,kind,preview),bars=fixture();
  assert.equal(doc.conditions.length,1);
  const snap=strategySessionSnapshot(doc.conditions,bars,'15m');
  assert.equal(snap.high,115);
  assert.equal(snap.low,85);
  assert.equal(snap.from,bars[2].time);
  assert.equal(snap.to,bars.at(-2).time);
  assert.equal(snap.bars.length,5);
  assert.equal(strategySessionSnapshot(doc.conditions,fixture(undefined,115),'15m'),null);
  assert.equal(strategySessionSnapshot(doc.conditions,bars,'30m'),null);
  bars.splice(3,1);
  assert.equal(strategySessionSnapshot(doc.conditions,bars,'15m'),null);
 }
});

test('unbound, ambiguous, malformed or unsafe session requests cannot create runnable drawings',()=>{
 for(const q of ['Mark the session high','Draw Fibonacci from low to high on the session range',
  'If close above 10, mark the session low','If close above the 08:00-09:00 London high or close below 9, mark the session high',
  'Mark the 08:00-09:00 London high\nMark the 10:00-11:00 UTC low',
  'Draw Fibonacci from low to low on the 08:00-09:00 London range',
  'Draw Fibonacci from high to low on the 08:00-09:00 Atlantis range',
  'Mark the 08:00-09:00 high','Mark the 08:00-09:00 London low then buy gold',
  trigger+'mark the session high and cancel orders']){
  const doc=compile(q);
  assert.ok(doc.unresolved.length,q);
  assert.ok(!doc.command&&!doc.branches?.length,q);
 }
});

test('an explicit matching session and a reference to the broken edge use the same source',()=>{
 const explicit=drawing(trigger+'draw Fibonacci from low to high on the '+range+' range','fibUp',/low.*high/i);
 assert.equal(explicit.conditions.length,1);
 drawing(trigger+'mark it','high',/session high/i);
 drawing('If price sweeps the '+range+' low, mark the swept level','low',/session low/i);
 assert.equal(compile(trigger+'mark the swept level').command,null);
 assert.equal(compile(trigger+'mark the 08:00-09:00 New York high').command,null);
 assert.equal(compile(trigger+'mark the 08:00-09:00 London weekdays high').command,null);
});
test('separate requests for high and low merge into one verified range',()=>{
 const doc=compile('Mark the '+range+' high\nMark the '+range+' low');
 assert.equal(doc.sessionDrawings.join(','),'range');
 assert.equal(doc.lines.length,1);
 assert.equal(doc.conditions.length,1);
});
