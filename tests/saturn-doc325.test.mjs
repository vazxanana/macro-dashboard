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
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>vm.runInNewContext('('+source.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0]+')');
const parse=fn('setupReasonRequest'),index=fn('setupReasonIndex');
const items=[{name:'Bullish',location:'row 9'},{name:'Bearish',location:'row 14'}];
const checks=[{status:'miss'},{status:'match'}];
test('questions use the displayed order, explicit row, or unique status',()=>{
 const pick=(q,last=null)=>index(parse(q),items,checks,[checks[1],checks[0]],last);
 assert.equal(pick('Why did the first one match?'),1);
 assert.equal(pick('Why did row 9 pass?'),0);
 assert.equal(pick('Why didn’t it qualify?'),0);
 assert.equal(pick('Why did it pass?'),1);
 assert.equal(pick('Why did it fail?',1),1);
 assert.equal(pick('What about the bearish setup?'),1);
 assert.equal(pick('Why did the third one miss?'),-1);
 assert.equal(parse('Why did the first one pass and then buy?'),null);
});
test('never infer a subject from ties or duplicate names',()=>{
 assert.equal(index(parse('Why did it match?'),items,[checks[1],checks[1]],null,null),-1);
 assert.equal(index(parse('Why did bullish fail?'),[items[0],items[0]],checks,null,null),-1);
});
test('a failed setup retains the passing and failing comparisons and excludes the live price',async()=>{
 const text='Timeframe: M15\nBullish setup\nClose above 10\nClose below 11\nDraw Fibonacci';
 const result=await scan({text},tools,plan,'gbpusd','15m',bars,core);
 const check=result.results[0];
 assert.equal(check.status,'miss');
 assert.deepEqual([...check.evidence].map(r=>r.pass),[true,false]);
 assert.match(check.evidence[0].detail,/11 vs 10/);
 assert.match(check.evidence[1].detail,/11 vs 11/);
});
test('no fabricated evidence for an unavailable feed',async()=>{
 const text='Timeframe: H4\nBullish setup\nClose above 10\nDraw Fibonacci';
 const result=await scan({text},tools,plan,'gbpusd','15m',bars,core,async()=>null);
 assert.equal(result.results[0].status,'unknown');
 assert.equal(result.results[0].evidence,undefined);
});
