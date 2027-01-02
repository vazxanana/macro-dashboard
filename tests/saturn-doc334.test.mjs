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
import library from '../api/_companion-library.js';
const rows=['Setup\tCondition\tDrawing','Range\tclose above 1\tFibonacci','Breakout\t""\tblue box'];
const sheet={text:rows.join('\n'),worksheet:'London',sheetRows:[2,4,14]};
const replacement='Breakout\tclose below 20\tblue box';
async function fixture(){
 const db=new Map();
 const companionStore={get:async k=>structuredClone(db.get(k)),put:async(k,value)=>db.set(k,{value:structuredClone(value),etag:'1'})};
 const call=(b,u='owner')=>library.service({u},b,{BLOB_READ_WRITE_TOKEN:'fixture'},{companionStore});
 const data=Buffer.from('PK\x03\x04[Content_Types].xml xl/workbook.xml xl/_rels/workbook.xml.rels').toString('base64');
 const {file:{id}}=await call({action:'companionUpload',name:'Rules.xlsx',data});
 const index={action:'companionIndex',id,expectedUser:'owner',...sheet};
 const read={action:'companionText',id,identifySources:true};
 await call(index);
 const get=()=>call({...read,routine:true,expectedUser:'owner'});
 const save={action:'companionRoutineDraft',id,expectedUser:'owner',index:2,sourceLine:rows[2],operation:'saveRow',text:replacement,revision:(await get()).revision};
 return {call,save,get,index,read};
}
test('saved row drafts are private, revision checked and independent from original citations',async()=>{
 const {call,save,get,read}=await fixture();
 const saved=await call(save);
 const d=await get();
 assert.equal(d.revision,saved.revision);
 assert.equal((await call(read)).rowDrafts,undefined);
 assert.doesNotMatch(JSON.stringify(await call({action:'companionList'})),/below 20/);
 assert.equal(d.text,sheet.text);
 assert.equal(lib.worksheetAnswer(d,14).excerpt,rows[2]);
 assert.equal(lib.explainDocumentSetup(d,'row 14',tools).corrected,true);
 assert.deepEqual([...lib.explainDocumentSetup(d,'Breakout',tools).rules],['close below 20']);
 const result=await scan(d,tools,plan,'gbpusd','15m',bars,core);
 assert.equal(result.matches,2);
 assert.equal(lib.compareDocumentSetups(d,[],tools).sides[1].item.corrected,true);
 await assert.rejects(call(save));
 await assert.rejects(call({...save,revision:d.revision},'fred'));
 await assert.rejects(call({...read,routine:true,expectedUser:'owner'},'fred'));
});
test('forgetting one correction keeps others, and a changed row mapping clears all',async()=>{
 const {call,save,get,index}=await fixture();
 await call(save);
 const next={...save,index:1,sourceLine:rows[1],text:'Range\tclose above 10\tFibonacci',revision:(await get()).revision};
 await call(next);
 const {text,...forget}=save;
 await call({...forget,revision:(await get()).revision,operation:'forgetRow'});
 assert.deepEqual((await get()).rowDrafts,{1:next.text});
 await call(index);
 assert.deepEqual((await get()).rowDrafts,{1:next.text});
 await call({...index,sheetRows:[2,5,14]});
 assert.equal((await get()).rowDrafts,undefined);
});
test('corrections reject stale source text, extra lines, hidden controls and changed worksheet identity',async()=>{
 const {call,save,get,index}=await fixture();
 for(const patch of [{index:0},{index:10},{index:'2'},{text:replacement+'\nNext'},{text:'\u202e'+replacement},{sourceLine:rows[1]},{text:rows[2]}])
  await assert.rejects(call({...save,...patch}));
 await call(save);
 await call({...index,worksheet:'Asia'});
 assert.equal((await get()).rowDrafts,undefined);
});
test('table drafts keep shared rules and cannot change labels or shift columns',()=>{
 const text='Timeframe: M15\n'+sheet.text;
 const d={text,rowDrafts:{3:replacement}};
 const info=lib.explainDocumentSetup(d,'Breakout',tools);
 assert.equal(info.destination,'switch to M15');
 assert.equal(info.corrected,true);
 for(const bad of ['Other\tclose below 20\tblue box','Breakout\tclose below 20','Breakout\tclose below 20\tbuy now']){
  const invalid=lib.explainDocumentSetup({...d,rowDrafts:{3:bad}},'Breakout',tools);
  assert.ok(invalid.incomplete);
 }
});
