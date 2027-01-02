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
const compile=text=>lib.compileStrategyDocument(text,tools);
const fix=(text,field,value)=>lib.checkSetupEdit(text,compile(text).cell,field,value,tools);
const raw='Setup\tCondition\tIndicators\tDrawing\nLondon\t""\tunknown study\tred spaceship';
test('each valid repair moves to the next problem and only the last enables a chart plan',()=>{
 const first=fix(raw,'condition','close above 1');
 assert.equal(first.partial,true);
 assert.equal(lib.setupEditField(first.check.cell),'indicator');
 assert.ok(first.check.unresolved.length);
 for(const bad of ['draw Fibonacci','another unknown study','buy now','EMA 20 and run']){
  assert.equal(fix(first.next,'indicator',bad),null);
 }
 const second=fix(first.next,'indicator','EMA 20');
 assert.equal(second.partial,true);
 assert.equal(lib.setupEditField(second.check.cell),'drawing');
 assert.ok(second.check.unresolved.length);
 const last=fix(second.next,'drawing','blue box');
 assert.equal(last.partial,false);
 assert.equal(last.check.unresolved.length,0);
 assert.equal(last.check.branches[0].conditions[0].label,'close above 1');
 assert.match(last.check.branches[0].command,/EMA 20.*blue box/i);
 assert.equal(raw.split('\n')[1],'London\t""\tunknown study\tred spaceship');
});
test('a later blank does not hide a bad timeframe or a second unsupported action',()=>{
 const source='Timeframe,Condition,Drawing\n,,""';
 assert.equal(fix(source,'timeframe','M37'),null);
 const first=fix(source,'timeframe','M15');
 assert.equal(first.partial,true);
 assert.equal(fix(first.next,'condition','moonlight'),null);
 const next=fix(first.next,'condition','close above 1');
 assert.equal(next.partial,true);
 assert.equal(lib.setupEditField(next.check.cell),'drawing');
 assert.equal(fix(next.next,'drawing','Fibonacci').partial,false);
});
test('do not choose between blank action columns or swap a drawing for an indicator',()=>{
 const empty=compile('Condition,Indicators,Drawing\nclose above 1,,');
 assert.equal(lib.setupEditField(empty.cell),null);
 const text='Condition,Indicators\nclose above 1,';
 assert.equal(fix(text,'indicator','draw Fibonacci'),null);
 assert.equal(fix(text,'indicator','RSI 14').partial,false);
});
test('session and exclusion corrections keep the guard on an unfinished setup',()=>{
 const text='Session,Unless,Drawing\n,,Fibonacci';
 assert.equal(fix(text,'session','morning'),null);
 const draft=fix(text,'session','08:00-11:00 London');
 assert.equal(draft.partial,true);
 assert.equal(lib.setupEditField(draft.check.cell),'exclusion');
 const done=fix(draft.next,'exclusion','close below 10');
 assert.equal(done.partial,false);
 assert.equal(done.check.branches[0].conditions.length,2);
});
