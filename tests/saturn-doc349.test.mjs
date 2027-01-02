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
const {stats,question,rank}=new Function(['ruleFailures','ruleFailureQuestion','nearMissAnswer','closestNearMiss'].map(fn).join('\n')+';return {stats:ruleFailures,question:ruleFailureQuestion,rank:closestNearMiss}')();
test('strict equality ranks first, ties newest first, live bars excluded',async()=>{
 const {rows}=await strategyHistory(simple,'15m',series([12,10.9,11,10.9,10.8,11]),core,null,50,null,false,null,true);
 const groups=stats(rows,[simple]).stats;
 const pick=i=>rank(rows,groups,groups,null,i);
 assert.equal(pick(0).index,2);
 assert.match(pick(0).text,/strictly higher/);
 assert.equal(pick(1).index,3);
 assert.match(pick(1).text,/2 tied/);
 assert.equal(pick(2).index,1);
 assert.equal(pick(4).index,undefined);
 assert.equal(question('Show the closest near miss for row 14').word,'row 14');
 assert.equal(question('Next closest near miss').move,'rankNext');
 assert.equal(question('Show the closest RSI near miss').unit,'RSI');
 assert.equal(question('Closest near miss then buy'),null);
});
test('RSI and price use separate rankings and mixed operands supply no distance',async()=>{
 const rsi=compile('If RSI 2 above 80, mark demand');
 const combined={branches:[{...simple,label:'Price'},{...rsi,label:'Strength'}],unresolved:[]};
 const {rows}=await strategyHistory(combined,'15m',series([14,13,12,10,9,8,7]),core,null,50,null,false,'any',true);
 const groups=stats(rows,combined.branches).stats;
 assert.match(rank(rows,groups,groups,null,0).text,/different units/);
 assert.match(rank(rows,groups,groups,'RSI',0).text,/Strength/);
 assert.match(rank(rows,groups,groups,'price',0).text,/Price gap/);
 const mixed=compile('If RSI 2 above close, mark demand');
 const result=await strategyHistory(mixed,'15m',series([14,13,12,10,9,8,7]),core,null,1,null,false,null,true);
 assert.ok(mixed.unresolved.length);
 assert.equal(result,null);
});

test('decimal chart prices keep the quoted distance',async()=>{
 const setup=compile('If close below 19555, mark supply');
 const {rows}=await strategyHistory(setup,'15m',series([19550,19555.61,19557]),core,null,1,null,false,null,true);
 assert.equal(rows[0].nearEvidence[0].distance,0.61);
});
