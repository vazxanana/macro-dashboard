import {strategyGrid} from '../scripts/vendor/saturn-pdf-table.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const scan=window.AureumCompanionLibrary.scanDocumentSetups;
const plan=command=>tools.chartBatchIntent(command,{nativeEdits:true,routine:true});
const bars=Array.from({length:30},(_,i)=>({time:1700000000+i*900,close:i===29?5:11}));

const lib=window.AureumCompanionLibrary;
const prefix='## Shared rules:\nTimeframe: M15\nClose above 7\n';
const header='Setup\tCondition\tDrawing';
const first='Range\tclose below 10\tblue box';
const last='Breakout\tclose above 10\tFibonacci';
const text=prefix+[header,first,last].join('\n');
const check=text=>scan({text},tools,plan,'gbpusd','15m',bars.map(b=>({...b,close:5})),core);
test('common rules reach whole-table and individual compilation, explanation and scan',async()=>{
 for(const sep of ['\t',',',';','|']){
  let source=text.replaceAll('\t',sep);
  if(sep==='|')source=source.replace('\nRange','\n---|---|---\nRange');
  const doc={text:source};
  const all=lib.compileStrategyDocument(source,tools);
  assert.deepEqual([...all.unresolved],[]);
  assert.equal(all.branches.length,2);
  const items=lib.documentSetups(doc,true,tools);
  assert.equal(items.length,2);
  for(const [i,item] of items.entries()){
   const selection=lib.documentTableSetup(source,item.name);
   assert.equal(selection.shared,true);
   assert.equal(item.source(),selection.text);
   const info=lib.explainDocumentSetup(doc,item.name,tools);
   assert.equal(info.rules.length,2);
   assert.match(info.rules.join(' '),/above 7/);
   assert.equal(all.branches[i].conditions.length,2);
  }
  const result=await check(source);
  assert.equal(result.misses,2);
  assert.equal(result.matches,0);
  const allowed=await check(source.replace('above 7','above 3'));
  assert.equal(allowed.matches,1);
  assert.equal(allowed.misses,1);
 }
});
test('unsupported shared instructions prevent a matching setup from running',async()=>{
 const bad=text.replace('Close above 7','Only after the mystery signal confirms');
 assert.equal((await check(bad)).unknown,2);
 assert.equal(lib.explainDocumentSetup({text:bad},'Range',tools).incomplete,true);
});
test('PDF page references survive repeated headers and shared rules',()=>{
 const lead=prefix+header+'\n'+first+'\n\n';
 const source=lead+header+'\n'+last;
 const markers=[[0,1],[lead.length,2]];
 const selected=lib.documentTableSetup(source,'Breakout',markers);
 assert.equal(selected.label,'Breakout · page 2');
 assert.equal(selected.text,prefix+header+'\n'+last);
 assert.equal(lib.documentTableSetup(source,'Range'),null);
 assert.equal(lib.documentTableSetup(source+'\n\n'+header,'Range',markers),null);
});
test('reject mixed sections, broken rows and worksheet offsets',()=>{
 for(const source of ['Setup: Evening\n'+text,text+'\nShort\tbad',text+'\n'+header]){
  assert.equal(lib.documentTableSetup(source,'Range'),null);
 }
 assert.equal(lib.documentSetups({text,worksheet:'Data',sheetRows:[1,2,3,4,5,6]},true,tools).length,0);
});

const cell=(str,x,y)=>({str,transform:[10,0,0,10,x,y],dir:'ltr',width:4*str.length,height:10});
const row=(y,fields)=>fields.flatMap((v,i)=>v?[cell(v,10+100*i,y)]:[]);
test('PDF geometry preserves single-column rules above a table and rejects split layouts',async()=>{
 const grid=[...row(800,['Setup','Condition','Drawing']),...row(780,['Range','close below 10','blue box'])];
 const intro=[cell('Common rules:',10,860),cell('Timeframe: M15',10,840),cell('Close above 7',10,820)];
 const source=strategyGrid([...grid,...intro]);
 assert.equal(source,prefix.replace('## Shared','Common')+header+'\n'+first);
 assert.equal((await check(source)).misses,1);
 assert.equal(strategyGrid([...intro,cell('Other',300,820),...grid]),null);
 assert.equal(strategyGrid([...intro,...grid,cell('Footer',10,750)]),null);
 assert.equal(strategyGrid(intro),null);
});
