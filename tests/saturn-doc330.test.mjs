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
const head='Condition\tDrawing',first='close below 2\tFibonacci',second='close above 7\tblue box';
const text=[head,first,second].join('\n');
const check=d=>scan(d,tools,plan,'gbpusd','15m',bars,core);
test('unnamed records keep the original index across selection and compilation',async()=>{
 for(const sep of ['\t','|',',',';']){
  const body='Shared rules:\nTimeframe: M15\n'+text.replaceAll('\t',sep);
  const doc={text:body};
  const result=lib.documentTableSetup(body,'2');
  assert.equal(result.label,'Setup 2 · line 5');
  assert.equal(result.text,body.replace(first.replace('\t',sep)+'\n',''));
  assert.equal(lib.compileStrategyDocument(result.text,tools,result.numbered).branches[0].label,'Setup 2');
  assert.equal(lib.explainDocumentSetup(doc,'Setup 2',tools).name,'Setup 2');
  const report=lib.compareDocumentSetups(doc,['Setup 1','Setup 2'],tools);
  assert.equal(report.sides[1].branch.label,'Setup 2');
  const scanResult=await check(doc);
  assert.equal(scanResult.matches,1);
  assert.equal(scanResult.results[1].status,'match');
  assert.match(scanResult.results[0].reason,/Setup 1/);
 }
});
test('numbering excludes repeated PDF headings, Markdown separators and blank lines',()=>{
 const intro=head+'\n'+first+'\n\n';
 const hit=lib.documentTableSetup(intro+head+'\n'+second,'setup 2',[[0,2],[intro.length,5]]);
 assert.equal(hit.label,'Setup 2 · page 5');
 const md='|Condition|Drawing|\n|---|---|\n|close above 1|box|\n\n|close below 1|red box|';
 assert.equal(lib.documentTableSetup(md,'2').label,'Setup 2 · line 5');
});
test('Excel setup numbers differ from physical rows and survive sparse shared instructions',async()=>{
 const sheet={worksheet:'London',sheetRows:[2,4,8,14],text:'Timeframe\tM15\n'+text};
 const hit=lib.worksheetAnswer(sheet,'2',true);
 assert.equal(hit.row,14);
 assert.equal(hit.numbered,'Setup 2');
 assert.equal(lib.worksheetAnswer(sheet,2),null);
 assert.equal(lib.worksheetAnswer(sheet,14,true).source,hit.source);
 assert.equal(lib.explainDocumentSetup(sheet,'Setup 2',tools).location,'row 14');
 assert.equal((await check(sheet)).matches,1);
});
test('do not assign numbers to broken named rows, unknown columns or repeated headers',()=>{
 for(const input of ['Setup\t'+head+'\n""\t'+first,head+'\tOther\n'+first+'\tvalue',text+'\n'+head,text+'\nBad','Condition\tSymbol\nclose above 1\tgold']){
  assert.equal(lib.documentTableSetup(input,'1'),null);
 }
 const named='Setup\t'+head+'\nRange\t'+first;
 assert.equal(lib.documentTableSetup(named,'1'),null);
});
test('a numbered setup can be selected beyond the six-branch compile limit',()=>{
 const many=[head,...Array(12).fill(first),second].join('\n');
 assert.equal(lib.documentTableSetup(many,'13').numbered,'Setup 13');
 assert.equal(lib.documentTableSetup(many,'14'),null);
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const fn=name=>vm.runInNewContext('('+source.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0]+')');
 assert.equal(fn('worksheetRoutineRequest')('Setup 13 in Rules.xlsx').setup,'13');
});
