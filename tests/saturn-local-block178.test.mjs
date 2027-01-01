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
test('rank sole misses and inspect newly eligible candles while keeping the full-match anchor',async()=>{
 const p=await fixture(['price above 13','volume at least 0']);
 p.ask('when did all conditions last match');
 assert.match(p.ask('which rule blocked the most matches').status,/2 sole misses, 2 total misses/);
 const trial=p.ask('what if i skip the top blocker');
 assert.match(trial.status,/Fully measured matches • 3 → 5 of 5/);
 assert.match(p.ask('first extra match').status,/Extra match 1 of 2.*close 10/s);
 assert.match(p.ask('next extra match').status,/Extra match 2 of 2.*close 12/s);
 assert.match(p.ask('next extra match').status,/No extra match in that direction/);
 assert.match(p.ask('previous extra match').status,/close 10/);
 assert.match(p.ask('back to the original candle').status,/close 18/);
 assert.match(p.ask('go back to that match').status,/close 18/);
 assert.equal(p.calls(),1);
});
test('equal sole misses prompt for an exact choice and missing readings stay separate',async()=>{
 const p=await fixture(['price above 10','close below 18']);
 p.ask('check the last 5 candles');
 assert.match(p.ask('what if we skip the main blocker').status,/There is a tie/);
 assert.match(p.ask('without condition one').status,/3 → 4 of 5/);
 const q=await fixture(['price above 9','RSI 3 above 60']);
 q.ask('check the last 5 candles');
 const v=q.ask('show blockers');
 const id=v.status.match(/Condition (\d+) • RSI 3/)[1];
 const trial=q.ask('without rule '+id);
 assert.match(trial.status,/2 → 2 of 5.*3 more would qualify only by ignoring missing/s);
 assert.match(q.ask('first extra match').status,/No extra match/);
});
test('passage omission keeps related conditions together and rejects stale prices',async()=>{
 const p=await fixture(['price above 13. Gold H1 close below 18','volume at least 0']);
 const v=p.ask('check the last 5 candles');
 const id=v.status.match(/PRICE • [^\n]+\nCondition \d+ • Passage (\d+)/)[1];
 assert.match(p.ask('without passage '+id).status,/2 → 5 of 5/);
 p.bars[3].close=15;
 assert.match(p.ask('last extra match').status,/history changed/);
 const q=await fixture(['price above 13']);
 q.ask('check the last 3 candles');
 assert.match(q.ask('without condition one').status,/no conditions to check/);
});
