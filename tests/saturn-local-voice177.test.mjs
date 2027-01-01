import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
const hear=voice.fix;

test('voice review preserves the scope of chart thresholds and citations',()=>{
  assert.equal(hear('Hey Saturn, could you please show me the one sided thresh holds from my notes on this chart?'),'show one-sided chart thresholds');
  assert.equal(hear('Which limits in my notes clash?'),'show conflicting chart thresholds');
  assert.equal(hear('Walk me through the fourth threshold'),'explain threshold 4');
  assert.equal(hear('Read threshold number twenty-one'),'explain threshold 21');
  assert.equal(hear('Where does that lower bound come from?'),'show lower bound sources');
  assert.equal(hear('Show me the evidence for the upper limit'),'show upper bound sources');
  assert.equal(hear('Which passages caused that contradiction?'),'isolate this conflict');
  assert.equal(hear('What happens if we leave out the third passage for now?'),'what if we skip passage 3');
});
test('spoken conflict review reaches the source reader without rewriting the notes',async()=>{
  let view,calls=0;
  const reader=tasks.sourceReader({allowed:()=>true,clock:()=>5000,storage:()=>null,paint:v=>view=v,
    chartStudies:()=>({ready:true,market:'xau',frame:'1h',indicators:[]}),
    lookup:async()=>{calls++;return {references:['above 60','below 50'].map((op,i)=>({
      file:'File '+i,offset:0,excerpt:'Momentum note '+i+'. Gold H1 RSI 14 '+op+'.'
    }))}}});
  reader.handle('search my notes for momentum');
  await new Promise(r=>setImmediate(r));
  view.controls.find(c=>c.label==='Check chart context').run();
  const ask=q=>{assert.equal(reader.handle(hear(q)),true,q);return view;};
  assert.match(ask('Which thresholds in my notes conflict?').status,/No common value/);
  assert.match(ask('Explain the first threshold').status,/Threshold 1 of 1/);
  assert.match(ask('Which notes caused this clash?').status,/Smallest exclusions/);
  assert.match(ask('What if we leave out the first passage?').status,/Hypothetical only/);
  assert.equal(ask('Where did the upper limit come from?').rows.length,1);
  assert.equal(calls,1);
});
test('spoken joint strategy checks keep direction, stage and omitted rule',()=>{
  assert.equal(hear('Look for conflicts across my short exit rules, leaving out the second rule'),'check joint compatibility for short exits without rule 2');
  assert.equal(hear('Check for conflicts in my long entries and submit'),'Check for conflicts in my long entries and submit');
  assert.equal(hear('Could rules one, rule four, and rule five be true at the same time?'),'can rules 1 and 4 and 5 hold together');
});
test('spoken shared closing time queries preserve selected intervals',()=>{
  assert.equal(hear('Did aitch four and em fifteen agree at their last common candle close?'),'compare h4 and m15 at the shared close');
  assert.equal(hear('Compare the four-hour chart with the one hour chart as of the same closing time'),'compare h4 and h1 at the shared close');
  assert.equal(hear('Check weekly versus daily at the common close'),'compare w1 and d1 at the shared close');
  assert.equal(hear('Align all time frames at the synchronised candle close'),'compare all timeframes at the shared close');
  assert.equal(hear('Check that same pair at their last shared close'),'compare that pair at the shared close');
  assert.equal(hear('Was that clash just a timing difference?'),'was the split due to timing');
  assert.equal(hear('Take me to the oldest common candle close'),'earliest shared close');
});
test('avoid speculative numbers, repeated rules, unrelated limits and compound requests',()=>{
  for(const s of ['Show me my limits','Compare aitch four and aitch four at the common close',
    'Did aitch for and em fifteen agree at the same closing time?',
    'Could rules one, two and two hold together?','What if I skip the sixth passage?',
    'Do not show conflicting thresholds','Show conflicting thresholds and approve drawing',
    'Read the fourth threshold and close my position','Check the conflicting thresholds or maybe the overlapping thresholds'])
    assert.equal(hear(s),s);
});
