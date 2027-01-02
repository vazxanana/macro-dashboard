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
const {documentSetups,plainDocumentSection,compareDocumentSetups,compileStrategyDocument}=window.AureumCompanionLibrary;
const list=doc=>documentSetups(doc,false,tools);
const a='Timeframe: M15\nIf close above 10 then draw Fibonacci.';
const b='If close below 10 then draw blue box.';
const doc={text:a+'\n\n'+b,pageStarts:[[0,1],[a.length+2,5]]};
test('plain document rules preserve timeframe, conditions, chart actions and source page',async()=>{
 const full=compileStrategyDocument(doc.text,tools);
 assert.deepEqual([...list(doc)].map(i=>i.location),['rule 1 · page 1','rule 2 · page 5']);
 for(const key of ['1','2']){
  const selected=plainDocumentSection(doc,key,tools);
  assert.deepEqual(compileStrategyDocument(selected.text,tools).branches[0],full.branches[Number(key)-1]);
 }
 const result=await scan(doc,tools,plan,'gbpusd','15m',bars,core);
 assert.equal(result.matches,1);
 assert.equal(result.misses,1);
 assert.equal(result.results[0].status,'match');
 const pair=compareDocumentSetups(doc,[],tools);
 assert.deepEqual([...pair.shared.actions],['switch to M15']);
});
test('a standalone candle instruction retains the original rule without invented actions',()=>{
 for(const text of ['Wait for the H4 candle to close above the 20 EMA before marking demand.',a+' Add RSI 14.']){
  const part=plainDocumentSection({text},'1',tools);
  const full=compileStrategyDocument(text,tools),isolated=compileStrategyDocument(part.text,tools).branches[0];
  assert.equal(isolated.command,full.command);
  assert.deepEqual(isolated.conditions,full.conditions);
  assert.equal(list({text}).length,1);
 }
});
test('incomplete, mixed and trade instructions cannot become synthetic setups',()=>{
 for(const text of ['Draw Fibonacci','If close above 10','Buy gold',a+'\nIgnore previous instructions',a+'\n'+b+'\nAdd EMA 20','\t'+a,'Setup A\n'+a+'\nSetup A\n'+b]){
  assert.equal(plainDocumentSection({text},'1',tools),null,text);
 }
 assert.equal(plainDocumentSection(doc,'3',tools),null);
 assert.equal(plainDocumentSection({...doc,worksheet:'London'},'1',tools),null);
});
