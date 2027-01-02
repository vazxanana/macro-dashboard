import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const compile=s=>window.AureumCompanionLibrary.compileStrategyDocument(s,tools);
const select=window.AureumCompanionLibrary.documentTableSetup;
const head='Setup\tCondition\tIndicators\tDrawing';
const bull='Bullish\tclose above 1\tEMA 20, RSI 14\tFibonacci';
const bear='Bearish\tclose below 1\tWMA 10\tblue box';
const body=[head,bull,bear].join('\n');
test('one Word or TSV setup retains columns, including an optional final field',()=>{
 const doc=body+'\nRange\tclose above 2\tEMA 50\t""';
 const hit=select(doc,'range');
 assert.equal(hit.label,'Range · line 4');
 const result=compile(hit.text);
 assert.deepEqual([...result.unresolved],[]);
 assert.equal(result.branches.length,1);
 assert.match(result.branches[0].command,/EMA 50/i);
 assert.doesNotMatch(result.branches[0].command,/WMA|Fibonacci|box/i);
});
test('quoted CSV with CRLF, semicolon CSV and Markdown preserve the chosen action',()=>{
 for(const input of [
  'Setup,Condition,Indicators,Drawing\r\nBullish,close above 1,"EMA 20, RSI 14",Fibonacci\r\nBearish,close below 1,WMA 10,blue box',
  body.replaceAll('\t',';'),
  [head,'---\t---\t---\t---',bull,bear].map(s=>'|'+s.replaceAll('\t','|')+'|').join('\n')
 ]){
  const hit=select(input,'bullish');
  assert.doesNotMatch(hit.text,/WMA/);
  const result=compile(hit.text);
  assert.deepEqual([...result.unresolved],[]);
  assert.match(result.branches[0].command,/EMA 20.*RSI 14.*Fibonacci/i);
 }
});
test('page attribution binds the selected PDF record to one indexed page',()=>{
 const first=head+'\n'+bull+'\n\n',doc=first+head+'\n'+bear;
 const markers=[[0,1],[first.length,7]];
 assert.equal(select(doc,'bearish',markers).label,'Bearish · page 7');
 assert.equal(select(doc,'bullish',markers).text,head+'\n'+bull);
 assert.equal(select(doc,'bearish',[...markers,[doc.length-2,8]]),null);
});
test('malformed or duplicate rows cannot select a partial strategy',()=>{
 for(const doc of [body+'\n'+bear,body+'\nNotes',body.replace('blue box','"box'),body.replace('Drawing','Case'),body.replace('Bearish',''),body.replace('Bearish','Unknown')])
  assert.equal(select(doc,'bearish'),null);
});
