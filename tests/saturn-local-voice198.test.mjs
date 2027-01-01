import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';

function check(rows){
  for(const [raw,want] of rows)assert.equal(voice.fix(raw),want,raw);
}
test('walk and simulate a chart sequence without approving it',()=>{
  check([
    ['Hey Saturn, walk me through my chart plan','dry run chart plan'],
    ['Show me a dry run of the chart plan step number nine, sorry I meant step five','dry run chart plan step 5'],
    ['Walk me through the fourth step of my chart plan','dry run chart plan step 4'],
    ['Read the next chart plan step','next chart plan step'],
    ['Explain the current chart plan step','repeat chart plan step'],
    ['What would happen if chart plan step number three failed?','simulate failure at chart plan step 3'],
    ['What would this chart plan change?','show chart plan footprint'],
    ['Which chart plan steps conflict?','show chart plan conflicts'],
    ['Read the next chart plan conflict','next chart plan conflict'],
    ['Explain the conflict at chart plan step eight','explain chart plan conflict at step 8'],
    ['Preview the fix for chart plan step seven','preview chart plan fix at step 7']
  ]);
});
test('distinguish prerequisites from dependents and review legal moves',()=>{
  check([
    ['Explain chart plan dependencies','show chart plan dependencies'],
    ['Where are the bottlenecks in the chart plan?','show chart plan bottlenecks'],
    ['Which steps depend on chart plan step number four?','what depends on chart plan step 4'],
    ['What has to happen before chart plan step five?','show prerequisites for chart plan step 5'],
    ['Where can I move chart plan step two?','show safe positions for chart plan step 2'],
    ['Could chart plan step number four go before step two?','can chart plan step 4 come before step 2'],
    ['What if we moved chart plan group two after group four, actually the second one should be group five?','preview moving chart plan group 2 after group 5'],
    ['Review my chart plan edit history','show chart plan edit history']
  ]);
});
test('named checkpoints remain distinct from interrupted plan receipts',()=>{
  check([
    ['Read my interrupted chart plan check point','show plan checkpoint'],
    ['Show me all saved chart plan check points','list chart plan checkpoints'],
    ['Which chart plan checkpoints match?','find matching chart plan checkpoints'],
    ['Read my chart plan checkpoint called london morning','inspect chart plan checkpoint london morning'],
    ['Contrast chart plan checkpoints london versus new york step by step','compare chart plan checkpoints london and new york step by step'],
    ['Read chart plan comparison step five, actually seven','show chart plan comparison step 7'],
    ['Read the next chart plan difference','next chart plan difference'],
    ['Explain the previous chart plan comparison step','previous chart plan comparison step']
  ]);
});
test('the actual task parser receives a dry proposal with the corrected anchor',()=>{
  const phrase=voice.fix('What if we moved chart plan step five before step four, sorry second should be three?');
  assert.equal(phrase,'preview moving chart plan step 5 before step 3');
  const [request]=tasks.plan(phrase);
  assert.equal(request.action,'sequenceEdit');
  assert.deepEqual(request.edit,{op:'move',group:false,number:5,side:'before',anchor:3,dry:true});
});
test('preserve ambiguous edits, unsupported approval language and unrelated controls',()=>{
  for(const raw of [
    'What if we moved chart plan step three after group four?',
    'What if we moved chart plan group two after group three, actually four?',
    'Preview moving chart plan group three after group five, sorry first should be step one',
    'Can chart plan step two go before step two?',
    'Dry run chart plan step zero','Review chart plan step four and approve',
    'Read chart plan checkpoint morning then open gold','Save chart plan checkpoint afternoon',
    'Compare chart plan checkpoints first versus second and sell',
    'Read my chart plan step five\nthen execute','Walk me through chart plan step two, sorry group four'
  ])assert.equal(voice.fix(raw),raw,raw);
});
