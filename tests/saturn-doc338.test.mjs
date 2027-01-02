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
const compare=window.AureumCompanionLibrary.compareSetupHistory;
const plan=gate=>compile('Setup\tCondition\tDrawing\nLondon\t'+gate+'\tFibonacci');
const a=plan('close above 10'),b=plan('close below 12');

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const body=source.slice(source.indexOf(' function impactQuestion('),source.indexOf(' function routineAction('));
const {parse,answer}=new Function(body+'return {parse:impactQuestion,answer:impactAnswer}')();
test('walk changed signals in chronological order and distinguish the previous candle',async()=>{
 const report=await compare(a,b,'15m',series([0,9,12,11,10,13,99]),core);
 let selected=5,filter;
 function ask(q){
  const reply=answer(report,selected,parse(q),filter);
  if(reply.index!==undefined){selected=reply.index;filter=reply.filter;}
  return reply;
 }
 const lost=ask('Why did the last match disappear?');
 assert.equal(lost.index,5);
 assert.match(lost.text,/Original matched.*13 versus 12/);
 assert.equal(ask('Previous one').index,2);
 assert.equal(ask('Previous candle').index,1);
 assert.equal(ask('Latest new match').index,4);
 assert.match(ask('Why?').text,/10 versus 10.*Revised setup matched/);
 assert.equal(ask('Previous one').index,1);
 assert.match(ask('Previous one').text,/No earlier new match/);
 assert.equal(ask('Next change').index,2);
 assert.equal(ask('First unchanged match').index,3);
 assert.match(ask('Which rules changed?').text,/close above 10.*close below 12/);
 assert.equal(ask('First unverified candle').index,0);
});
test('no original means no conclusions about gained or lost signals',async()=>{
 const report=await compare(null,b,'15m',series([1,9,10]),core);
 for(const q of ['Why did the signal appear?','Last lost match','Which condition changed?']){
  assert.match(answer(report,1,parse(q)).text,/original/i);
 }
 assert.match(answer(report,1,parse('What changed here?')).text,/Revised setup matched/);
});
test('comparison follow-ups never accept additional actions',()=>{
 for(const q of ['Why did the match disappear and buy now','Show previous one then run','Draw the last change','Run that setup'])assert.equal(parse(q),null);
});
