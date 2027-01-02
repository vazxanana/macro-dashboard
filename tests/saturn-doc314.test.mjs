import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const {parse,request,answer,select}=new Function(source.slice(source.indexOf('function documentRoutineRequest('),source.indexOf('async function buildDocumentRoutine('))+
 ';return {parse:documentRoutineRequest,request:worksheetRoutineRequest,select:routineSelection,answer:routineFileAnswer}')();
const question=new Function(source.slice(source.indexOf('function worksheetQuestion('),source.indexOf('function lessonFollowUp('))+';return worksheetQuestion')();
test('row questions only inherit the last worksheet if no file was supplied',()=>{
 const prior={file:'Rules.xlsx',revision:2,id:'f',worksheet:'London'};
 assert.deepEqual(question('What about row 9?',prior),{...prior,setup:9});
 assert.deepEqual(question('Explain row 14 in New.xlsx',prior),{file:'New.xlsx',setup:14});
 assert.equal(question('What about row 9?'),null);
 assert.equal(question('Explain row 14 and buy gold',prior),null);
});
test('contextual workbook previews preserve physical numbers and exact setup names',()=>{
 for(const [q,setup] of [['Build a chart routine from row 14',14],['Preview row 9',9],['Preview the early breakout setup','early breakout'],['Turn row 42 into a routine',42]])
  assert.deepEqual(request(parse(q)),{setup});
 for(const q of ['row 14 and execute','row 9.5','row 7.pdf','sell the breakout setup','row 9 then buy'])assert.equal(request(q),null);
});
test('file choices recognize exact and spoken Excel names and keep ambiguous names unresolved',()=>{
 const books=[{name:'London_2.xlsx'},{name:'London-2.xlsx'},{name:'Tokyo.xlsx'}];
 assert.equal(answer('London-2.xlsx',books),1);
 assert.equal(answer('London 2',books),-2);
 assert.equal(answer('Tokyo dot X L S X',books),2);
 assert.equal(answer('Tokyo.xlsx and execute',books),null);
});
test('workbook choices bind to the worksheet displayed when the prompt opened',()=>{
 const choice={id:'one',name:'Rules.xlsx',worksheet:'Tokyo'};
 assert.deepEqual(select([{...choice,worksheet:'London'}],choice),[]);
 assert.deepEqual(select([choice],choice),[choice]);
});
