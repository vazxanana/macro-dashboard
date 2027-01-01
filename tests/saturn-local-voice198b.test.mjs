import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';

function check(cases){
  for(const [phrase,target] of cases)assert.equal(voice.fix(phrase),target,phrase);
}
test('recovery reports and prerequisite questions keep the original step identity',()=>{
  check([
    ['Read me my chart recovery status','show chart recovery report'],
    ['Explain the chart re covery dependencies','show chart recovery prerequisites'],
    ['Which chart recovery step can we retry first?','what can i retry first in chart recovery'],
    ['List chart recovery repairs','show chart recovery corrections'],
    ['Show me the skipped chart recovery steps','show skipped chart recovery steps'],
    ['Review my chart recovery exclusion history','show chart recovery skip history'],
    ['Why was chart recovery step three excluded, actually step four?','explain prerequisites for chart recovery step 4'],
    ['What does chart recovery step number twelve depend on?','explain prerequisites for chart recovery step 12']
  ]);
});
test('distinguish paths, path comparisons and dry restorations',()=>{
  check([
    ['Walk me through my chart recovery report','show chart recovery report'],
    ['Read the chart recovery route to original step three','preview chart recovery path to step 3'],
    ['Show me the chart recovery path for steps two and four','preview chart recovery path to steps 2 and 4'],
    ['Use chart recovery path to step three','preview chart recovery path to step 3'],
    ['Trace chart recovery route to steps two, step five and step six, actually second one should be four','preview chart recovery path to steps 2 and 4 and 6'],
    ['Compare my chart recovery routes to original step two versus original step four','compare chart recovery paths to steps 2 and 4'],
    ['What if we restored chart recovery steps two and three with their pre requisites?','preview restoring chart recovery steps 2 and 3 with prerequisites'],
    ['Restore chart recovery step two with prerequisites','preview restoring chart recovery step 2 with prerequisites']
  ]);
});
test('spoken chart selections and studies stay dry and bound to their original steps',()=>{
  check([
    ['Correct chart recovery step one to open gold haitch four','preview correcting chart recovery step 1 to open gold 4h'],
    ['Preview changing chart recovery step number two to exponential moving average thirty','preview correcting chart recovery step 2 to EMA 30'],
    ['What if we corrected chart recovery steps two to EMA thirty and step three to RSI sixteen?','preview correcting chart recovery steps 2 to EMA 30 and 3 to RSI 16']
  ]);
});
test('the repair parser produces a proposal with no chart writes or recorded changes',async()=>{
  const state=[];
  const env={now:()=>1700000000000,load:()=>({}),alerts:()=>[],onDesk:()=>true,snap:()=>JSON.stringify(state),
    chart:()=>{throw Error('not ready');},undesk:()=>{},desk:s=>{state.push(s);return 'OK';}};
  const initial=await tasks.run([{do:'chart',market:'xau',frame:'1h'},{do:'ind',list:[{t:'ema',n:20}]},
    {do:'ind',list:[{t:'rsi',n:14}]},{do:'level',price:100,market:null}],env);
  assert.match(initial.text,/unfinished chart action/);
  const ask=async raw=>{
    const q=voice.fix(raw);
    return (await tasks.run(tasks.planContext(q,env)||tasks.plan(q),env)).text;
  };
  assert.match(await ask('Correct chart recovery steps two to EMA thirty and three to RSI sixteen'),/Proposed repair only/);
  assert.match(await ask('Review chart recovery corrections'),/No active corrections/);
  assert.deepEqual(state,[]);
});
test('do not resolve ambiguous numbers, missing targets or mixed commands',()=>{
  for(const phrase of [
    'Read chart recovery route to steps two and two',
    'Trace chart recovery route to steps one and two, actually four',
    'Trace chart recovery route to steps one hundred and two',
    'Compare chart recovery paths to step two and three and five',
    'Read chart recovery route to steps one, two, three, four, five, six and seven',
    'Preview changing chart recovery step one to open gold',
    'Preview repairing chart recovery steps two to EMA thirty and two to RSI twelve',
    'What if we corrected chart recovery step three to RSI fourteen then sell?',
    'Read chart recovery prerequisites\nand execute',
    'Preview changing chart recovery step two to EMA thirty and approve'
  ])assert.equal(voice.fix(phrase),phrase,phrase);
});
