import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,strategyHistory}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const start=Date.UTC(2026,0,12)/1000;
const bar=(time,close=10)=>({time,close,open:10,high:Math.max(close,11),low:Math.min(close,9)});
const series=values=>values.map((v,i)=>bar(start+i*900,v));
const simple=compile('If close above 11, mark demand');



const doc={branches:[{...simple,label:'High'},{...compile('If close below 15, mark supply'),label:'Low'}],unresolved:[]};
const check=(mode,signal)=>strategyHistory(doc,'15m',series([10,9,12,16,99]),core,null,3,signal,false,mode);
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>src.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const {stats,question,answer}=new Function(['ruleFailures','ruleFailureQuestion','nearMissAnswer'].map(fn).join('\n')+';return {stats:ruleFailures,question:ruleFailureQuestion,answer:nearMissAnswer}')();
test('near misses navigate only verified candles and distinguish strict equality',async()=>{
 const {rows}=await strategyHistory(simple,'15m',series([10,9.75,12,11,99]),core,null,50,null,false,null,true);
 const groups=stats(rows,[simple]).stats;
 const pick=(move,index)=>answer(rows,groups,groups,move,index);
 assert.match(pick('latest').text,/strictly higher/);
 assert.match(pick('previous',3).text,/9\.75.*1\.25 below 11/);
 assert.equal(pick('next',1).index,3);
 assert.equal(pick('next',3).index,undefined);
 assert.equal(pick('current',2).index,undefined);
 assert.deepEqual(question('Explain the latest near miss for the bearish setup'),{near:true,move:'latest',word:'bearish'});
 assert.equal(question('Previous near miss then sell'),null);
});
test('each setup keeps its own evidence even when another setup qualified',async()=>{
 const {rows}=await strategyHistory(doc,'15m',series([10,9,12,16,99]),core,null,3,null,false,'any',true);
 const groups=stats(rows,doc.branches).stats;
 assert.match(answer(rows,groups,[groups[0]],'latest').text,/High .*2 below 11/);
 assert.match(answer(rows,groups,[groups[1]],'latest').text,/Low .*1 above 15/);
});

test('multi-candle failures use their observed sequence rather than a single distance',async()=>{
 const setup=compile('Wait for 2 consecutive candles to close above 100 before marking demand.');
 const {rows}=await strategyHistory(setup,'15m',series([95,98,105,120]),core,null,1,null,false,null,true);
 const groups=stats(rows,[setup]).stats;
 assert.equal(rows[0].nearEvidence[0].distance,undefined);
 assert.match(answer(rows,groups,groups,'latest').text,/98 vs 100.*105 vs 100/);
});
