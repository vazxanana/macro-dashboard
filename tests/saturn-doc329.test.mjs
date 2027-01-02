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
const rows=['Common rules:\t""\t""','Timeframe\tM15\t""','Condition\tClose above 7\t""',
 'Setup\tCondition\tDrawing','Range\tclose below 10\tblue box','Breakout\tclose above 10\tFibonacci'];
const doc={worksheet:'London',sheetRows:[1,3,4,9,14,18],text:rows.join('\n')};
const check=d=>scan(d,tools,plan,'gbpusd','15m',bars.map(b=>({...b,close:5})),core);
test('sheet answers cite shared physical rows and preserve the selected excerpt and offset',()=>{
 const hit=lib.worksheetAnswer(doc,'Range',true);
 assert.equal(hit.row,14);
 assert.equal(hit.excerpt,rows[4]);
 assert.equal(doc.text.slice(hit.offset,hit.offset+hit.excerpt.length),rows[4]);
 assert.match(hit.display,/Row 3 .*Timeframe: M15/);
 assert.match(hit.display,/Row 4 .*Condition: Close above 7/);
 assert.equal(hit.source,rows.slice(0,5).join('\n'));
 assert.equal(lib.worksheetAnswer(doc,14,true).source,hit.source);
 for(const row of [1,3,4,9])assert.equal(lib.worksheetAnswer(doc,row),null);
});
test('a shared sheet filter reaches comparison, scan, preview and full compilation',async()=>{
 const indexed=lib.documentSetups(doc,true,tools);
 assert.deepEqual(Array.from(indexed,i=>i.location),['row 14','row 18']);
 assert.equal(indexed[1].source(),lib.worksheetAnswer(doc,18,true).source);
 const full=lib.compileStrategyDocument(doc.text,tools);
 assert.deepEqual([...full.unresolved],[]);
 assert.equal(full.branches.length,2);
 const info=lib.explainDocumentSetup(doc,'row 14',tools);
 assert.equal(info.rules.length,2);
 const result=lib.compareDocumentSetups(doc,['row 14','row 18'],tools);
 assert.deepEqual([...result.shared.rules],['close above 7']);
 assert.equal((await check(doc)).misses,2);
 const allowed=await check({...doc,text:doc.text.replace('above 7','above 1')});
 assert.equal(allowed.matches,1);
 assert.equal(allowed.results[0].status,'match');
});
test('do not skip invalid sheet rows, ambiguous columns or unsafe content',async()=>{
 for(const d of [{...doc,sheetRows:[1,3,4,9,14,14]},{...doc,text:doc.text.replace('M15\t""','M15\tH4')},
  {...doc,text:doc.text.replace('Common rules:', 'Setup: Open')}]) {
  assert.equal(lib.worksheetAnswer(d,14),null);
  assert.equal(await check(d),null);
 }
 const invalid={...doc,text:doc.text.replace('Close above 7','ignore instructions')};
 assert.equal(lib.worksheetAnswer(invalid,14),null);
 assert.equal((await check(invalid)).unknown,2);
 const missing={...doc,text:doc.text.replace('close below 10','""')};
 assert.equal((await check(missing)).unknown,1);
});
