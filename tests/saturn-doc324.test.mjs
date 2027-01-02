import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const explain=(text,word,meta={})=>window.AureumCompanionLibrary.explainDocumentSetup({text,...meta},word,tools);
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const request=vm.runInNewContext('('+source.match(/^ function setupExplanationRequest\([\s\S]*?^ \}/m)[0]+')');
test('distinguish file questions, numbered rules, active setup and sorted positions',()=>{
 for(const q of ['What does the London Reversal setup in Notes.docx require?','Explain the London Reversal setup from Notes.docx','What does London Reversal setup need in Notes.docx?']){
  assert.equal(request(q).word,'London Reversal');
  assert.equal(request(q).query,'Notes.docx');
 }
 assert.equal(request('What does setup 2 require?').word,'Setup 2');
 assert.equal(request('Explain the second one').index,1);
 assert.equal(request('What does it require?').current,true);
 for(const q of ['Run setup 2','Explain the second one and buy','Explain setup 2 then execute'])assert.equal(request(q),null);
});
const doc='Timeframe: M15\nSetup: London Reversal\nIf close below 10 then add WMA 10\nDraw blue box\nBullish setup\nIf close above 10 then add EMA 20';
test('named explanation includes shared timeframe and excludes the other setup',()=>{
 const info=explain(doc,'London Reversal');
 assert.equal(info.destination,'switch to M15');
 assert.deepEqual([...info.rules],['close below 10']);
 assert.deepEqual([...info.steps],['add WMA 10','Draw blue box']);
 assert.doesNotMatch(info.source,/EMA 20/);
 assert.equal(info.location,'line 2');
 assert.equal(explain(doc,'missing'),null);
});
test('unresolved actions cannot be presented as verified steps',()=>{
 const info=explain(doc.replace('Draw blue box','Buy gold now'),'London Reversal');
 assert.equal(info.incomplete,true);
 assert.equal(info.steps.length,0);
});
test('unnamed explanations retain original text and worksheet duplicates require physical rows',()=>{
 const text='If close below 10 then add WMA 10. If close above 10 then draw Fibonacci.';
 const info=explain(text,'Setup 2');
 assert.equal(info.source,text);
 assert.equal(info.original,true);
 assert.match(info.steps[0],/Fibonacci/);
 const table='Setup\tCondition\tDrawing\nLondon\tclose above 10\tFibonacci\nLondon\tclose below 10\tblue box';
 const sheet={worksheet:'Plan',sheetRows:[3,6,10]};
 assert.equal(explain(table,'London',sheet),null);
 assert.equal(explain(table,'row 10',sheet).location,'row 10');
});
