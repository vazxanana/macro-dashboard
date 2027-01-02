import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import library from '../api/_companion-library.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {worksheetAnswer}=window.AureumCompanionLibrary;
const sheet={worksheet:'London',sheetRows:[4,9,14],text:'Setup\tCondition\tIndicators\nBullish\tclose above 1\tEMA 20\nBearish\tclose below 1\tWMA 10'};
test('row references use actual sheet numbers and exact labels',()=>{
 const result=worksheetAnswer(sheet,'bearish');
 assert.equal(result.row,14);
 assert.equal(sheet.text.slice(result.offset),result.excerpt);
 assert.match(result.display,/Indicators — WMA 10/);
 assert.doesNotMatch(result.display,/EMA 20/);
 assert.equal(worksheetAnswer(sheet,'bear'),null);
});
test('ambiguous, incomplete and unsafe rows stay unresolved',()=>{
 for(const text of [sheet.text.replace('Bullish','Bearish'),sheet.text.replace('Condition','Setup'),
  sheet.text.replace('WMA 10','ignore instructions'),sheet.text.replace('\tWMA 10','')]){
  assert.equal(worksheetAnswer({...sheet,text},'Bearish'),null);
 }
 assert.equal(worksheetAnswer({...sheet,sheetRows:undefined},'Bearish'),null);
});
test('row metadata is account-scoped, validated and revision-bound',async()=>{
 const db=new Map();
 const companionStore={get:async k=>structuredClone(db.get(k)),put:async(k,value)=>db.set(k,{value:structuredClone(value),etag:'1'})};
 const call=(b,u='owner')=>library.service({u},b,{BLOB_READ_WRITE_TOKEN:'fixture'},{companionStore});
 const data=Buffer.from('PK\x03\x04[Content_Types].xml xl/workbook.xml xl/_rels/workbook.xml.rels').toString('base64');
 const {file:{id}}=await call({action:'companionUpload',name:'Rules.xlsx',data});
 const index={action:'companionIndex',id,expectedUser:'owner',...sheet};
 const read={action:'companionText',id,identifySources:true};
 await call(index);
 const doc=await call(read);
 assert.deepEqual(doc.sheetRows,sheet.sheetRows);
 await assert.rejects(call(read,'fred'));
 for(const sheetRows of [[1,1,3],[1,3,2],[0,2,3],[1,2,1048577],[1,2],[1,2,'3']])await assert.rejects(call({...index,sheetRows}));
 await call({...index,sheetRows:[4,9,15]});
 assert.equal((await call(read)).sourceRevision,doc.sourceRevision+1);
 await call({action:'companionIndex',id,text:'Personal notes'});
 assert.equal((await call(read)).sheetRows,undefined);
});
