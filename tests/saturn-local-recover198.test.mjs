import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function report(queued=false){
  const group=queued?'Preview':'Retry';
  return [
    'Original chart steps • 1 completed, 4 pending, 1 excluded.',
    '1. Completed • private label. Already applied, do not repeat.',
    '3. '+group+' 1 • Add private study • Indicator was not verified. Check the period and free slots before adding it again.',
    '4. '+group+' 2 • private label • Not attempted. Verify the earlier indicator and period first.',
    '5. Excluded • private label. Outside this preview.',
    '7. '+group+' 3 • Draw level 12345 • Failed with no detected chart change. Check for an existing drawing at the requested level. Keep earlier unfinished steps in order.',
    '8. '+group+' 4 • Save layout • Save was skipped. Check the finished view and layout name before approving a write.',
    ...queued?[]:['Say “preview chart recovery step by step” to queue only the unfinished actions.'],
    (queued?'Next':'Next after preview')+' • original step 3 • Add private study. Say “apply next chart step” once, then check the chart.',
    'Excluded actions will not run with this preview.',
    '40 seconds left. '+(queued?'Preview unchanged.':'Nothing queued.')
  ].join('\n');
}
function fixture(text=report(),command='show chart recovery report',ok=true){
  let now=1000;
  const talk=S.create({desk,now:()=>now});
  talk.hear();talk.did(command,'do');talk.outcome(ok,text);
  const ask=q=>{
    talk.hear();
    const r=talk.rewrite(q,'');
    assert.equal(r?.ask,undefined);
    assert.doesNotMatch(r?.text||'',/private label|12345|private study|apply next chart step/i);
    return r?.text||'';
  };
  return {ask,clock:n=>now=n,talk};
}
test('match original IDs to retry indices without claiming an unlisted action ran',()=>{
  const f=fixture();
  assert.match(f.ask('show step mapping'),/completions • 1.*Excluded • 5.*nothing was queued.*step 3 → retry 1.*step 7 → retry 3/s);
  assert.match(f.ask('which original step is retry step two?'),/Original step 4.*Not attempted/);
  assert.match(f.ask('did original step 2 run?'),/No matching reported/);
  assert.match(f.ask('what blocked that step?'),/earlier indicator/);
  assert.match(f.ask('did step one work?'),/Completed.*Leave it out/);
  assert.match(f.ask('what about step five?'),/Exclusion alone/);
});
test('keep failure, missing verification and skipped actions separate',()=>{
  const {ask}=fixture();
  assert.match(ask('which steps failed?'),/step 7.*Reported failure/);
  assert.match(ask('which steps were unverified?'),/step 3.*Indicator not verified/);
  assert.match(ask('which steps were skipped?'),/step 4.*step 8.*Save skipped/s);
  assert.match(ask('first skipped step'),/step 4/);
  assert.match(ask('next skipped step'),/step 8/);
  assert.match(ask('next skipped step'),/unchanged/);
  assert.match(ask('what should I verify for that step?'),/layout name/);
});
test('queued preview numbers stay distinct from retry numbers and never produce a replay',()=>{
  const {ask}=fixture(report(true));
  assert.match(ask('what is queued?'),/report described a preview/);
  assert.match(ask('what about retry step 1?'),/used preview numbers/);
  assert.match(ask('what about preview step 1?'),/step 3 → preview 1/);
  for(const q of ['again','retry step four','try again','repeat that step'])assert.match(ask(q),/Nothing repeated/);
});
test('reported timing never renews on followups or clock rollback',()=>{
  const f=fixture();
  f.clock(36000);
  assert.match(f.ask('how long is left?'),/5 seconds/);
  f.clock(35000);
  assert.match(f.ask('first pending step'),/historical results/);
  f.clock(40000);
  assert.match(f.ask('next pending step'),/historical results/);
  const old=fixture();
  old.clock(41000);
  assert.match(old.ask('what is left?'),/expired/);
});
test('malformed, mismatched or private reports never supply a recovery mapping',()=>{
  for(const f of [fixture(report().replace('4 pending','5 pending')),fixture(report().replace('Retry 2','Retry 1')),
    fixture(report().replace('step 3 •','step 4 •')),fixture(report(),'remember this'),fixture(report(),'explain chart recovery step 3')]){
    assert.doesNotMatch(f.ask('show step mapping'),/Original step 3 →/);
  }
});
test('a partial completion footer alone cannot establish the retry queue',()=>{
  const f=fixture('Some steps stopped.\nChart recovery • Completed chart steps 1, 3. Leave these out of the retry. Say “show chart recovery report” for original numbers or “show chart recovery prerequisites” for the next safe order.\nSay “preview unfinished chart steps” within two minutes to review 2 unfinished chart actions.','open a chart and add moving averages',false);
  assert.match(f.ask('which original step is retry step two?'),/only have the completion summary/);
  assert.match(f.ask('is anything queued?'),/doesn’t identify.*queue state/);
});
