import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {worksheetAnswer}=window.AureumCompanionLibrary;
const sheet={worksheet:'London',sheetRows:[4,9,14],text:'Setup\tCondition\tIndicators\nBullish\tclose above 1\tEMA 20\nBearish\tclose below 1\tWMA 10'};
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const {parse,request,files,answer}=new Function(source.slice(source.indexOf('function documentRoutineRequest('),source.indexOf('async function buildDocumentRoutine('))+
 ';return {parse:documentRoutineRequest,request:worksheetRoutineRequest,files:routineFiles,answer:routineFileAnswer}')();
test('direct previews distinguish a setup name from a physical row and retain spoken extensions',()=>{
 const books=[{name:'London_2.xlsx'},{name:'London_20.xlsx'}];
 for(const [q,setup] of [
  ['Please preview the early breakout setup in London_2.xlsx','early breakout'],
  ['Preview a routine from the bearish setup in London 2','bearish'],
  ['Turn row 14 of London 2 dot X L S X into a routine.',14],
  ['Preview row 9 in London 2.xlsx as a chart routine',9],
  ['Build a chart routine using the 14 setup from London 2','14']
 ]){
  const result=request(parse(q));
  assert.equal(result.setup,setup);
  assert.deepEqual(files(books,result.name),[books[0]]);
 }
 assert.equal(answer('the Excel file',[{name:'London_2.pdf'},...books.slice(0,1)]),1);
 assert.equal(answer('the Excel file',books),-2);
 for(const q of ['Run row 9 in Gold.xlsx','Preview row 14 in Gold.xlsx then execute','Preview row 1.5 in Gold.xlsx'])
  assert.equal(parse(q),null);
});
test('row selection skips headings and absent rows, and handles repeated names without picking the first',()=>{
 const repeated={...sheet,text:sheet.text.replace('Bearish','Bullish')};
 assert.equal(worksheetAnswer(repeated,'bullish'),null);
 assert.match(worksheetAnswer(repeated,14).excerpt,/WMA 10/);
 for(const n of [0,4,5,1.5,1048577,'14'])assert.equal(worksheetAnswer(repeated,n),null);
 assert.equal(worksheetAnswer({...sheet,text:sheet.text.replace('Bearish','')},14),null);
});
