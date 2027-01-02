import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const {parse,edit}=new Function(source.slice(source.indexOf(' function routineDefinitionWords('),source.indexOf(' function requestRoutineAction('))+';return {parse:routineStudyEdit,edit:reviseRoutineStudy}')();
const text='If close above EMA(20), mark demand\nIndicators: EMA 20, RSI 14';
test('a repeated period requires scope, preserving grouping and other indicators',()=>{
 const change=parse('Change EMA twenty to fifty');
 assert.equal(edit(text,change).choose,true);
 assert.equal(edit(text,{...change,scope:'first'}).next,text.replace('(20)','(50)'));
 assert.equal(edit(text,{...change,scope:'second'}).next,text.replace('EMA 20','EMA 50'));
 assert.equal(edit(text,{...change,scope:'both'}).next,text.replaceAll('20','50'));
});
test('spoken edits reject extra commands and out-of-range periods',()=>{
 for(const q of ['Change EMA 20 to 1','change EMA 20 to 400','change EMA 20 to 50 and draw Fibonacci','change EMA 20 to SMA 50']){
  assert.ok(parse(q).error,q);
 }
 assert.equal(parse('Change EMA 20 to 50 on my chart').error.includes('periods'),true);
 assert.equal(parse('change EMA 20 to fifty in this routine').to,50);
});
