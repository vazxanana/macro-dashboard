import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import {strategyGrid} from '../scripts/vendor/saturn-pdf-table.mjs';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const compile=s=>window.AureumCompanionLibrary.compileStrategyDocument(s,tools);
const cell=(str,x,y)=>({str,transform:[10,0,0,10,x,y],dir:'ltr',width:4*str.length,height:10});
const row=(y,fields)=>fields.flatMap((v,i)=>v?[cell(v,10+100*i,y)]:[]);
const header=row(800,['Setup','Condition','Indicators','Drawing']);
const bull=row(780,['Bullish','close above 1','EMA 20, RSI 14','Fibonacci']);
const bear=row(760,['Bearish','close below 1','WMA 10','blue box']);
test('column-major PDF text is reconstructed in visual order',()=>{
 const items=[...header,...bull,...bear].sort((a,b)=>a.transform[4]-b.transform[4]);
 const text=strategyGrid(items);
 assert.equal(text,'Setup\tCondition\tIndicators\tDrawing\nBullish\tclose above 1\tEMA 20, RSI 14\tFibonacci\nBearish\tclose below 1\tWMA 10\tblue box');
 const result=compile(text);
 assert.deepEqual([...result.unresolved],[]);
 assert.match(result.branches[0].command,/EMA 20.*RSI 14.*Fibonacci/i);
 assert.match(result.branches[1].command,/WMA 10.*blue box/i);
});
test('blank drawing and study cells stay in their own columns',()=>{
 const text=strategyGrid([...header,...bull.slice(0,-1),...bear.filter((_,i)=>i!==2)]);
 assert.match(text,/RSI 14\t""\nBearish\tclose below 1\t""\tblue box/);
 const doc=compile(text);
 assert.equal(doc.unresolved.length,0);
 assert.doesNotMatch(doc.branches[0].command,/Fibonacci|blue box/i);
 assert.doesNotMatch(doc.branches[1].command,/WMA|RSI|EMA/i);
});
test('a missing condition blocks the entire table',()=>{
 const doc=compile(strategyGrid([...header,...bull,...bear.filter((_,i)=>i!==1)]));
 assert.equal(doc.command,null);
 assert.match(doc.unresolved.join(' '),/Condition/i);
});
test('only identical headings may repeat at a page break',()=>{
 const first=strategyGrid([...header,...bull]),second=strategyGrid([...header,...bear]);
 assert.equal(compile(first+'\n\n'+second).branches.length,2);
 assert.ok(compile(first+'\n\n'+second.replace('Condition','Invalidation')).unresolved.length);
});
test('misaligned, overlapping, rotated and unrelated layouts fall back to plain text',()=>{
 for(const change of [a=>a[5].transform[4]+=18,a=>a[5].width=120,a=>a[5].transform[1]=10,
  a=>a[5].transform[5]-=5,a=>a[1].str='Date',a=>a[5].str='bad|split']){
  const items=structuredClone([...header,...bull,...bear]);change(items);
  assert.equal(strategyGrid(items),null);
 }
});
test('split runs within a cell preserve indicator values',()=>{
 const text=strategyGrid([...header,...bull.slice(0,2),cell('EMA',210,780),cell('20',225,780),bull[3]]);
 assert.match(text,/EMA 20\tFibonacci/);
});
