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
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>source.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const request=new Function(fn('setupExplanationRequest')+fn('correctionRequest')+';return correctionRequest')();
test('review requests distinguish the current draft, saved rows, files and specific setups',()=>{
 assert.equal(request('What changed?').current,true);
 assert.equal(request('What did I change in this draft?').current,true);
 assert.equal(request('Show my saved corrections in Guide.xlsx').query,'Guide.xlsx');
 assert.equal(request('Show corrections').current,undefined);
 assert.equal(request('What changed in row 14 of Rules.xlsx?').word,'row 14');
 assert.equal(request('Show corrections for setup 2 in Method.pdf').word,'Setup 2');
 assert.equal(request('What changed in the bearish setup?').word,'bearish');
 for(const q of ['Show corrections and buy','What changed in the last three candles?','Run corrections','What changed in row 14 and execute?'])assert.equal(request(q),null);
});
test('compare parsed fields, ignoring quote changes and retaining blank cells and original headings',()=>{
 const source='Shared rules:\nTimeframe: M15\nSetup,Condition,Indicators,Drawing\nRange,,"EMA 20, RSI 14",box';
 const draft=source.replace('Range,,','"Range",close below 10,').replace('box','blue box');
 const fields=lib.setupDifferences(source,draft);
 assert.deepEqual(JSON.parse(JSON.stringify(fields)),[
  {column:2,field:'Condition',before:'',after:'close below 10'},
  {column:4,field:'Drawing',before:'box',after:'blue box'}
 ]);
 assert.equal(lib.setupDifferences(source,draft.replace('M15','H4')),null);
 assert.equal(lib.setupDifferences(source,draft.replace('Range','Other')),null);
 assert.equal(lib.setupDifferences(source,draft+'\nextra'),null);
});
test('worksheet corrections distinguish duplicate names and original physical rows',()=>{
 const doc={worksheet:'Open',sheetRows:[3,9,14],text:'Setup\tCondition\tDrawing\nRange\tclose above 1\tbox\nRange\tclose below 7\tbox',
  rowDrafts:{1:'Range\tclose above 1\tFibonacci',2:'Range\tclose below 20\tbox'}};
 const rows=lib.documentSetups(doc,false,tools);
 assert.equal(lib.findDocumentSetup(rows,'Range',true),null);
 const item=lib.findDocumentSetup(rows,'row 14',true);
 const report=lib.correctedDocument(doc);
 const c=report.changes.find(c=>c.setup===item.setup);
 assert.equal(c.location,'row 14');
 assert.equal(c.fields.length,1);
 assert.equal(c.fields[0].after,'close below 20');
});
