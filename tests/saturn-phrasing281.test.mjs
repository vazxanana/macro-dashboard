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

function candles(...closes){
 const start=Date.UTC(2026,0,12,8)/1000;
 return [10,10,10,10,...closes,10].map((close,i)=>({
  time:start+i*900,open:10,close,high:Math.max(11,close),low:Math.min(9,close)
 }));
}

for(const [direction,edge,action,level,price] of [
 ['above','high','demand',11,12],['below','low','supply',9,8]
]){
 test('natural first-close phrasing '+direction+' the London '+edge+' requires the first strict break',()=>{
  const boundary='the 08:00\u201309:00 London '+edge;
  for(const q of [
   'Mark '+action+' on the first candle that closes '+direction+' '+boundary+'.',
   'Mark '+action+' when the first candle closes '+direction+' '+boundary+'.',
   'Mark '+action+' on the first close '+direction+' '+boundary+'.',
   'When the first candle closes '+direction+' '+boundary+', mark '+action+'.',
   'Mark '+action+' on the first bar that closes '+direction+' the '+edge+' of the 08:00-09:00 London.'
  ]){
   const doc=compile(q);
   assert.ok(doc.command,q+' '+doc.unresolved.join());
   assert.equal(doc.command.toLowerCase(),'mark '+action,q);
   assert.equal(doc.conditions.length,1,q);
   assert.equal(doc.conditions[0].range.firstOnly,true,q);
   assert.equal(doc.conditions[0].range.edge,edge,q);
   const evaluate=(...values)=>checkStrategyConditions(doc.conditions,candles(...values),core,undefined,'15m');
   assert.equal(evaluate(level)?.pass,false,q);
   assert.equal(evaluate(level,price)?.pass,true,q);
   assert.equal(evaluate(price,10,price)?.pass,false,q);
   assert.equal(checkStrategyConditions(doc.conditions,candles(price),core),null,q);
  }
 });
}

test('invalid, reversed and mixed instructions cannot degrade into an unconditional action',()=>{
 const prefix='Mark demand on the first candle that closes ';
 for(const tail of ['above the 08:00-09:00 London low','below the 08:00-09:00 London high',
  'above the 08:00-09:00 high','above the 08:00-09:00 Atlantis high',
  'above the 25:00-09:00 London high','above the 08:00-09:00 London high then buy gold',
  'above the 08:00-09:00 London high and cancel orders']){
  const doc=compile(prefix+tail);
  assert.ok(doc.unresolved.length,tail);
  assert.ok(!doc.command&&!doc.branches?.length,tail);
 }
});
