import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const check='which conditions matched on the last closed candle';
async function fixture(notes){
 const state={ready:true,market:'xau',frame:'1h',indicators:[],layout:1,activeChart:1};
 const bars=[10,12,14,16,18,300].map((close,i)=>({time:1700000000+i*3600,open:close,high:close+1,low:close-1,close,volume:i*100}));
 const sample={state,bars,seconds:3600};
 let view,calls=0;
 const reader=tasks.sourceReader({chartStudies:()=>state,chartCandles:()=>sample,allowed:()=>true,clock:()=>1700030000000,
  storage:()=>null,paint:v=>view=v,lookup:async()=>{calls++;return {references:notes.map((s,i)=>({
   file:'File '+i,offset:0,excerpt:'Momentum example '+i+'. Gold H1 '+s+'.'
  }))}}});
 reader.handle('search my notes for momentum');await new Promise(resolve=>setImmediate(resolve));
 return {sample,bars,calls:()=>calls,ask(q){assert.equal(reader.handle(q),true,q);return view;}};
}
test('use completed prices only, inspect history and filter without another search',async()=>{
 const p=await fixture(['price at least 18','close above 18','volume above 350','price above 1%']);
 assert.match(p.ask(check).status,/2 met • 1 missed • 1 unknown/);
 p.bars.at(-1).close=0;
 assert.equal(p.ask('show met checks').rows.length,2);
 assert.match(p.ask('previous candle').status,/close 16.*0 met • 3 missed • 1 unknown/s);
 assert.equal(p.ask('show unknown checks').rows.length,1);
 assert.match(p.ask('next candle').status,/Percentage basis unspecified/);
 assert.equal(p.calls(),1);
});
test('calculate close averages and Wilder readings, explain missing periods',async()=>{
 const p=await fixture(['SMA 3 above 15','EMA 3 at least 16','RSI 3 above 99','ATR 3 above 2','RSI below 50']);
 const report=p.ask(check).status;
 assert.match(report,/4 met • 0 missed • 1 unknown/);
 assert.match(report,/RSI • Need an explicit period/);
 assert.match(report,/SMA 3 • 16/);
 p.bars[1].volume=555;
 assert.match(p.ask('previous candle').status,/history changed/);
});
test('do not bridge gaps or trust mismatched durations or future tail timestamps',async()=>{
 const p=await fixture(['WMA 3 above 15']);
 p.bars[3].time+=1;
 assert.match(p.ask(check).status,/Need 3 consecutive/);
 p.sample.seconds=60;
 assert.match(p.ask(check).status,/duration does not match/);
 p.sample.seconds=3600;p.bars.at(-1).time+=86400;
 assert.match(p.ask(check).status,/later candle must confirm/);
});
