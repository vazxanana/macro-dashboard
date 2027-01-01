import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
const hear=voice.fix;

test('a spoken box request can only produce a preview',()=>{
  for(const [q,subject] of [
    ['Hey Saturn, could you draw a rectangle around the longest streak where all my conditions passed?','the longest matching run'],
    ['Box in the earliest run of full matches','the first matching run'],
    ['Sketch a box over the most recent matching stretch on my chart','the last matching run'],
    ['Show me a box around that matching streak','this matching run'],
    ['Mark a rectangle around the last three matching bars','the last 3 matches'],
    ['Preview a box covering the latest twenty-one full matches','the last 21 matches'],
    ['Draw a range box around the last one hundred and five candles where all rules were met','the last 105 matches']
  ])assert.equal(hear(q),'preview box around '+subject,q);
});

test('spoken omission requests keep the difference between a passage and a condition',()=>{
  for(const [q,canonical] of [
    ['Which condition stopped the most full matches?','show match blockers'],
    ['What would happen if I skipped the biggest blocker?','what if we skip the top blocker'],
    ['What if we dropped that rule?','what if we skip that condition'],
    ['What happens if I leave out the second passage for now?','what if we skip passage 2'],
    ['Compare without condition number twenty three','what if we skip condition 23'],
    ['Show me the latest additional matching candle','last extra match'],
    ['Take me to the prior new match','previous extra match'],
    ['Go back to my original bar','back to the original candle']
  ])assert.equal(hear(q),canonical,q);
});

test('ambiguous box counts and mixed approval or trade language stay outside the preview parser',()=>{
  for(const q of ['Box the last three or five matches','Box the last three hundred and one matches',
    'Draw a box around the last one match','Do not draw a box around the last three matches',
    'Preview a box around the last four matches and approve','Box the last four matches and buy',
    'Box the last two matches\nand confirm','"Box the last three matches"'])
    assert.doesNotMatch(hear(q),/^preview box around /i,q);
});

test('spoken blocker exploration returns to the original candle without searching again',async()=>{
  const state={ready:true,market:'xau',frame:'1h',indicators:[],layout:1,activeChart:1};
  const bars=[10,12,14,16,18,300].map((close,i)=>({time:1700000000+i*3600,open:close,high:close+1,low:close-1,close,volume:i*100}));
  let view,calls=0;
  const reader=tasks.sourceReader({chartStudies:()=>state,chartCandles:()=>({state,bars,seconds:3600}),allowed:()=>true,
    clock:()=>1700030000000,storage:()=>null,paint:v=>view=v,lookup:async()=>{calls++;return {references:
      ['price above 13','volume at least 0'].map((s,i)=>({file:'Note '+i,offset:0,excerpt:'Momentum example '+i+'. Gold H1 '+s+'.'}))}}});
  reader.handle('search my notes for momentum');await new Promise(resolve=>setImmediate(resolve));
  const ask=q=>{assert.equal(reader.handle(hear(q)),true,q);return view.status;};
  ask('When did all my rules last match?');
  assert.match(ask('What was the biggest match blocker?'),/2 sole misses/);
  assert.match(ask('What if we left out the top blocker?'),/2 extra matches/);
  assert.match(ask('Open the earliest new match'),/close 10/);
  assert.match(ask('Go to the next additional match'),/close 12/);
  assert.match(ask('Exit this omission preview'),/close 18/);
  assert.equal(calls,1);
});
