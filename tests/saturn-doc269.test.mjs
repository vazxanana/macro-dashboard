import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,matchStrategyBranches,checkStrategyConditions}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const source='Timeframe: H4\n## Bullish setup\nClose above the previous high\nEMA 20\nDraw Fibonacci\n## Bearish setup\nClose below the previous low\nWMA 10\nDraw a blue box';
const bars=(last,live)=>[8,10,last,live].map((close,time)=>({time,close,open:10,high:Math.max(close,10)+1,low:Math.min(close,10)-1}));
test('opposite setups keep independent actions and select by the last completed bar only',()=>{
 const result=compile(source);
 assert.equal(result.unresolved.length,0);
 assert.equal(result.branches.length,2);
 const [up,down]=result.branches;
 assert.match(up.command,/H4.*EMA 20.*Fibonacci/i);
 assert.doesNotMatch(up.command,/WMA|box/i);
 assert.match(down.command,/H4.*WMA 10.*blue box/i);
 assert.equal(matchStrategyBranches(result.branches,bars(12,2),core).index,0);
 assert.equal(matchStrategyBranches(result.branches,bars(7,22),core).index,1);
 assert.match(matchStrategyBranches(result.branches,bars(10,22),core).reason,/No setup/);
});
test('alternative sections cannot silently drop unsupported actions or apply without an independent gate',()=>{
 for(const text of [source+'\nBuy 3 contracts',source.replace('Close below the previous low',''),source.replace('Bearish','Bullish'),source.replace('Close above the previous high','If it looks right')]){
  const result=compile(text);
  assert.ok(result.unresolved.length);
  assert.equal(result.command,null);
 }
});
test('overlapping setups and missing measurements cannot select a default',()=>{
 const ambiguous=compile(source.replace('Close below the previous low','Close above 4'));
 assert.match(matchStrategyBranches(ambiguous.branches,bars(12,10),core).reason,/More than one/);
 const missing=compile(source.replace('Close below the previous low','RSI 14 below 55'));
 assert.match(matchStrategyBranches(missing.branches,bars(12,10),core).reason,/Not enough/);
});
test('a shared condition is required in each section',()=>{
 const result=compile('Condition: close above 8\n'+source);
 assert.ok(result.branches.every(b=>b.conditions.length===2));
 assert.match(matchStrategyBranches(result.branches,bars(7,22),core).reason,/No setup/);
});
test('candle direction, prior OHLC and a cross work without counting the live candle',()=>{
 const compileRules=q=>compile('Condition: '+q+'\nDraw: Fibonacci').conditions;
 assert.ok(checkStrategyConditions(compileRules('bullish candle and high above previous high'),bars(12,2),core).pass);
 assert.ok(checkStrategyConditions(compileRules('bearish candle and close below the prior candle low'),bars(6,22),core).pass);
 assert.ok(checkStrategyConditions(compileRules('close crosses above previous high'),bars(12,1),core).pass);
 const broken=bars(12,1);delete broken[1].high;
 assert.equal(checkStrategyConditions(compileRules('close above previous high'),broken,core),null);
});

test('separate inline conditional actions do not become a single impossible gate',()=>{
 const result=compile('Timeframe: H4\nIf close above 10, draw Fibonacci. If close below 10 then draw a blue box.');
 assert.equal(result.unresolved.length,0);
 assert.equal(result.branches.length,2);
 assert.match(result.branches[1].command,/blue box/);
 assert.equal(matchStrategyBranches(result.branches,bars(7,11),core).index,1);
 const unclear=compile('If close above 10, draw Fibonacci. If close below 10 then draw a blue box. Draw a trend line.');
 assert.ok(unclear.unresolved.length);
});
test('numbered alternatives keep their own gate after common chart instructions',()=>{
 const result=compile(source.replace('Bullish setup','Setup 1').replace('Bearish setup','Setup 2'));
 assert.equal(result.branches[1].label,'Setup 2');
 assert.equal(result.branches[0].conditions.length,1);
});
