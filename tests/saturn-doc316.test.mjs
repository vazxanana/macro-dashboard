import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {documentHeadingSetup:select,compileStrategyDocument}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const first='Shared rules:\nTimeframe: M15\n## Bullish setup\nIf close above 1 then add EMA 20\nDraw Fibonacci';
const second='**Setup: London Reversal**\nIf close below 1 then add WMA 10\nDraw blue box';
const doc=first+'\n\n'+second;
test('single-section and whole-document compilation agree on shared rules and actions',()=>{
 const full=compile(doc);
 assert.deepEqual([...full.unresolved],[]);
 assert.equal(full.branches.length,2);
 const section=select(doc,'london reversal',[[0,1],[first.length+2,7]]);
 assert.equal(section.label,'London Reversal · heading on page 7');
 assert.equal(section.shared,true);
 assert.doesNotMatch(section.text,/EMA|Fibonacci/);
 const result=compile(section.text);
 assert.equal(result.branches.length,1);
 assert.deepEqual(result.branches[0],full.branches[1]);
 assert.match(result.branches[0].command,/M15.*WMA 10.*blue box/i);
});
test('trailing shared rules belong to every selected setup',()=>{
 const text='Setup A\nIf close above 10 then add RSI 14\nLondon Breakout setup\nIf close below 10 then add EMA 20\nRules for all setups:\nTimeframe: H4';
 for(const name of ['A','setup a','London Breakout']){
  const result=compile(select(text,name).text);
  assert.deepEqual([...result.unresolved],[]);
  assert.match(result.branches[0].command,/H4/i);
 }
});
test('duplicate labels, malformed sections and mixed table text cannot leak another setup',()=>{
 for(const text of [doc+'\nSetup: LONDON REVERSAL\nDraw Fibonacci',doc+'\tOther','Setup: London Reversal\n',doc.replace('Setup:', 'Unlabelled:')])
  assert.equal(select(text,'London Reversal'),null);
 assert.equal(select(doc,'London Reversal',[[0,1],[first.length+8,3]]),null);
});
test('unresolved instructions in the selected section or shared rules still block execution',()=>{
 for(const text of ['Place a buy order\n'+doc,doc+'\nNever draw a box',doc.replace('If close below 1 then ','')]){
  const result=compile(select(text,'London Reversal').text);
  assert.ok(result.unresolved.length);
 }
});
