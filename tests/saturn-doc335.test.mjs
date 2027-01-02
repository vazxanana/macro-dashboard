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
const head='Setup\tCondition\tDrawing';
const first='London\t""\tFibonacci',last='New York\tclose above 20\tbad drawing';
const a='London\tclose below 20\tFibonacci',b='New York\tclose above 20\tblue box';
test('corrected whole worksheets agree with row scans while citations still show the original',async()=>{
 const original=['Timeframe\tM15\t""',head,first,last].join('\n');
 const doc={worksheet:'Guide',sheetRows:[1,3,14,20],text:original,rowDrafts:{2:a,3:b}};
 const copy=lib.correctedDocument(doc);
 assert.equal(doc.text,original);
 assert.equal(lib.worksheetAnswer(doc,14).excerpt,first);
 assert.deepEqual(Array.from(copy.changes,c=>c.location),['row 14','row 20']);
 const compiled=lib.compileStrategyDocument(copy.text,tools);
 assert.deepEqual([...compiled.unresolved],[]);
 assert.equal(compiled.branches.length,2);
 for(const [i,item] of lib.documentSetups(doc,true,tools).entries()){
  const individual=lib.compileStrategyDocument(item.source(),tools);
  assert.deepEqual(compiled.branches[i].conditions,individual.branches[0].conditions);
  assert.equal(compiled.branches[i].command,individual.branches[0].command);
 }
 const checked=await scan(doc,tools,plan,'gbpusd','15m',bars,core);
 assert.equal(checked.matches,1);
 assert.equal(checked.misses,1);
});
test('adjust later page offsets in the working copy without moving source references',()=>{
 const lead='Common rules:\nTimeframe: M15\n'+head+'\n'+first+'\n\n';
 const page2=head+'\n'+last;
 const text=lead+page2;
 const markers=[[0,2],[lead.length,3]];
 const copy=lib.correctedDocument({text,pageStarts:markers,rowDrafts:{3:a,6:b}});
 assert.equal(markers[1][0],lead.length);
 assert.equal(copy.pageStarts[1][0],lead.length+a.length-first.length);
 assert.equal(copy.text.slice(copy.pageStarts[1][0]),head+'\n'+b);
 assert.deepEqual(Array.from(copy.changes,c=>c.page),[2,3]);
 assert.equal(lib.compileStrategyDocument(copy.text,tools).branches.length,2);
 assert.equal(lib.documentTableSetup(copy.text,'New York',copy.pageStarts).label,'New York · page 3');
});
test('preserve original newlines and reject orphaned, relabelled and structurally invalid corrections',()=>{
 const doc={text:[head,first,last].join('\r\n')};
 assert.equal(lib.correctedDocument({...doc,rowDrafts:{2:b}}).text,[head,first,b].join('\r\n'));
 for(const rowDrafts of [{0:a},{3:b},{1:b},{1:a,2:'bad'},{1:'London\tclose below 20\tblue box\nextra'}]){
  assert.equal(lib.correctedDocument({...doc,rowDrafts}),null);
 }
});
test('saved data never skips compilation of unsupported instructions',()=>{
 const doc={text:[head,first,last].join('\n'),rowDrafts:{1:a,2:b.replace('blue box','buy now')}};
 const result=lib.compileStrategyDocument(lib.correctedDocument(doc).text,tools);
 assert.ok(result.unresolved.length);
 assert.equal(result.command,null);
});
