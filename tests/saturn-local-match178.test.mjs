import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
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
test('match windows keep indicator warm-up and exclude the forming high',async()=>{
 const p=await fixture(['SMA 3 at least 12','close below 18']);
 const first=p.ask('when did all conditions first match');
 assert.match(first.status,/2 of 5 completed candles matched all 2 conditions.*2 inconclusive/);
 assert.match(first.status,/close 14/);
 assert.match(p.ask('next match').status,/close 16/);
 assert.match(p.ask('check the last 3 candles').status,/2 of 3 completed candles.*0 inconclusive/);
 assert.match(p.ask('show the longest matching run').status,/Longest • 2 candles/);
 assert.match(p.ask('previous match').status,/close 14/);
 assert.match(p.ask('previous candle').status,/outside the selected review window/);
 assert.equal(p.calls(),1);
});
test('explain temporary loss and recovery even when the latest candle passes',async()=>{
 const p=await fixture(['price above 9','volume at least 0']);
 p.bars[2].close=8;p.bars[2].low=7;
 const first=p.ask('when did all conditions first match');
 assert.match(first.status,/latest of 2 ties/);
 assert.match(p.ask('what changed since that match').status,/PRICE > 9.*now met.*first missed.*first met again/);
 assert.match(p.ask('go back to that match').status,/close 10/);
 p.bars[1].close=11;
 assert.match(p.ask('next match').status,/history changed/);
});
test('unknown evidence never qualifies as a match or nearest miss',async()=>{
 const p=await fixture(['price above 9','RSI 20 above 50']);
 assert.match(p.ask('check the last 5 candles').status,/0 of 5 completed.*5 inconclusive/);
 assert.match(p.ask('show the closest miss').status,/No fully measured/);
 assert.match(p.ask('check the last 8 candles').status,/Choose 1 to 5/);
});
test('keep one threshold scope and distinguish conflict from insufficient data',async()=>{
 const p=await fixture(['price above 15','price below 12','volume above 100']);
 p.ask('show conflicting chart thresholds');
 const v=p.ask('when did all conditions last match');
 assert.match(v.status,/Selected thresholds only • PRICE.*incompatible/s);
 assert.equal(v.rows.length,2);
 assert.match(p.ask('show the closest miss').status,/Nearest miss.*1 of 2 met.*Latest tie/);
 assert.match(p.ask('show missed checks').rows[0].excerpt,/below 12/);
});
