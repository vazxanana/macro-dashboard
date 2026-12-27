import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {reviseStudyScope}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source=Object.freeze({market:'xau',frame:'1h',families:Object.freeze({ema:Object.freeze([10,20]),sma:[20],wma:[25],hma:[]})});
test('Study scope keeps only the named families and preserves the original chart',()=>{
 const result=reviseStudyScope(source,'Only match EMA and SMA.');
 assert.deepEqual(result,{...source,families:{ema:[10,20],sma:[20],wma:[],hma:[]}});
 assert.notEqual(result.families.ema,source.families.ema);
 assert.deepEqual(source.families.wma,[25]);
 assert.deepEqual(reviseStudyScope(source,'only match WMA').families,{ema:[],sma:[],wma:[25],hma:[]});
});
test('Study scope can exclude a family or a single period without touching matching periods on other studies',()=>{
 assert.deepEqual(reviseStudyScope(source,'leave out EMA').families,{ema:[],sma:[20],wma:[25],hma:[]});
 assert.deepEqual(reviseStudyScope(source,'leave out EMA 20').families,{ema:[10],sma:[20],wma:[25],hma:[]});
 assert.deepEqual(reviseStudyScope(source,'only match EMA 20').families,{ema:[20],sma:[],wma:[],hma:[]});
});
test('Study scope rejects empty, unchanged, unsupported and ambiguous requests and unrelated actions',()=>{
 for(const text of [null,'leave out EMA and SMA and WMA','only match EMA, SMA and WMA','leave out HMA','only match HMA','leave out EMA 5','only match EMA and RSI','leave out EMA and EMA 20','leave out EMA 20 then apply','only match EMA and save']){
  assert.equal(reviseStudyScope(source,text),null,text);
 }
});
