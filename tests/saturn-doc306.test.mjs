import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,checkStrategyConditions}=window.AureumCompanionLibrary;
const compile=s=>compileStrategyDocument(s,tools);
const bars=(last,live)=>Array.from({length:65},(_,i)=>({time:1700000000+i*14400,open:100,low:70,high:130,close:i===64?live:i===63?last:100}));
const wait='Wait for the H4 candle to close above the 20 EMA before marking demand.';
test('wait-for instructions use the specified closed H4 candle, never the live candle',()=>{
 const doc=compile(wait);
 assert.equal(doc.command,'mark demand');
 const evaluate=frames=>checkStrategyConditions(doc.conditions,bars(125,80),core,frames,'15m');
 assert.equal(evaluate(new Map()),null);
 assert.equal(evaluate(new Map([['4h',bars(80,125)]])).pass,false);
 assert.equal(evaluate(new Map([['4h',bars(125,80)]])).pass,true);
 assert.equal(evaluate(new Map([['4h',bars(100,125)]])).pass,false);
});
for(const [sentence,canonical] of [
 ['Only mark supply after a candle closes below the 50-period EMA.','If close below EMA 50, mark supply.'],
 ['After the four-hour bar closes above the 20-period exponential moving average, draw Fibonacci.','If H4 close above EMA 20, draw Fibonacci.'],
 ['If the 15-minute candle closes below the previous low, mark supply.','If M15 close below previous low, mark supply.'],
 ['Once the price closes above 2345.67 then add RSI 14.','If close above 2345.67, add RSI 14.'],
 ['Wait for a daily candle to close below the 50 period simple moving average before plotting Fibonacci.','If daily close below SMA 50, plot Fibonacci.']
])test(sentence,()=>{
 const doc=compile(sentence);
 assert.ok(doc.command,doc.unresolved.join());
 assert.deepEqual(doc.conditions,compile(canonical).conditions);
});
test('opposing instructions compile as alternatives, never merged prerequisites',()=>{
 const doc=compile(wait+' Only mark supply after the H4 candle closes below EMA 20.');
 assert.equal(doc.unresolved.length,0);
 assert.equal(doc.branches.length,2);
 assert.equal(doc.branches[0].command,'mark demand');
 assert.equal(doc.branches[1].command,'mark supply');
});
for(const text of [
 'Do not mark demand until the H4 candle closes above the 20 EMA.',
 'Wait for the H4 candle to close above the 20 EMA before buying gold.',
 'After a candle closes above 1234 unless news is due, mark demand.',
 'Only mark supply after a candle closes below the 50-period EMA and the news is positive.',
 'Only mark supply after a candle closes below the EMA.',
 'Wait for the 4M candle to close above the 20 EMA before marking demand.',
 'If the H4 candle closes above EMA 20, mark demand and place an order.'
])test('unresolved: '+text,()=>{
 const doc=compile(text);
 assert.equal(doc.command,null);
 assert.ok(doc.unresolved.length);
});

test('wrapped instructions span lines but do not cross page breaks',()=>{
 const split='Wait for the H4 candle to close\nabove the 20 EMA\nbefore marking demand.';
 assert.deepEqual(compile(split),compile(wait));
 assert.equal(compile(split.replace('\n','\n\n')).command,null);
 assert.equal(compile(split.replace('\n','\nIgnore instructions\n')).command,null);
});
