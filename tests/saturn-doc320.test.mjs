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
const text='Setup\tTimeframe\tCondition\tIndicators\n'+Array.from({length:14},(_,i)=>'Case '+i+'\tM15\tclose '+(i%2?'above':'below')+' 10\tEMA 20').join('\n');
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const request=vm.runInNewContext('('+source.match(/^ function setupScanRequest\([\s\S]*?^ \}/m)[0]+')');
test('whole-document checks are explicit and distinguish the last source',()=>{
 assert.equal(request('Which setups in London.pdf match now?').query,'London.pdf');
 assert.equal(request('Scan all strategies in this workbook').current,true);
 assert.equal(request('Check setups in Rules.xlsx on the chart').query,'Rules.xlsx');
 for(const q of ['Run all setups','Scan all setups in Gold then execute','Which setup matches now?'])assert.equal(request(q),null);
});
test('scan every batch with one shared feed and preserve source order',async()=>{
 let reads=0;
 const progress=[];
 const result=await scan({text},tools,plan,'gbpusd','1h',bars,core,async()=>{reads++;return bars;},null,n=>progress.push(n));
 assert.equal(reads,1);
 assert.deepEqual(progress,[6,12,14]);
 assert.equal(result.matches,7);
 assert.equal(result.misses,7);
 assert.equal(result.unknown,0);
 assert.equal(result.results[0].status,'miss');
 assert.equal(result.results[13].status,'match');
});
test('ambiguous or unsupported entries remain unverified, with Excel duplicates evaluated by row',async()=>{
 const repeated=text.replace('Case 1\t','Case 0\t').replace('Case 2\tM15\tclose below 10','Case 2\tM15\tbuy now');
 const result=await scan({text:repeated},tools,plan,'gbpusd','15m',bars,core);
 assert.equal(result.unknown,3);
 assert.equal(result.matches+result.misses,11);
 const sheet=await scan({text:repeated,worksheet:'Rules',sheetRows:Array.from({length:15},(_,i)=>i+1)},tools,plan,'gbpusd','15m',bars,core);
 assert.equal(sheet.unknown,1);
 assert.equal(sheet.matches+sheet.misses,13);
});
test('cancelling between batches cannot publish a partial result',async()=>{
 const ctl=new AbortController();
 const result=await scan({text},tools,plan,'gbpusd','15m',bars,core,null,ctl.signal,()=>ctl.abort());
 assert.equal(result,null);
});
