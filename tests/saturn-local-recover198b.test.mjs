import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

const report=[
  'Original chart steps • 1 completed, 4 pending, 1 excluded.',
  '1. Completed • private title. Already applied, do not repeat.',
  '3. Retry 1 • Add private indicator • Indicator was not verified. Check the period and free slots before adding it again.',
  '4. Retry 2 • private indicator • Not attempted. Verify the earlier indicator and period first.',
  '5. Excluded • private title. Outside this preview.',
  '7. Retry 3 • Draw level 9876 • Failed with no detected chart change. Check for an existing drawing at the requested level. Keep earlier unfinished steps in order.',
  '8. Retry 4 • Zoom in • Failed with no detected chart change. Check the current view before repeating a relative adjustment. Keep earlier unfinished steps in order.',
  'Say “preview chart recovery step by step” to queue only the unfinished actions.',
  'Next after preview • original step 3 • Add private indicator. Say “apply next chart step” once, then check the chart.',
  'Excluded actions will not run with this preview.',
  '60 seconds left. Nothing queued.'
].join('\n');
function session(text=report){
  let now=1000;
  const t=S.create({desk,now:()=>now});
  t.hear();t.did('show chart recovery report','do');t.outcome(true,text);
  const ask=q=>{
    t.hear();
    const answer=t.rewrite(q,'');
    assert.equal(answer?.ask,undefined);
    assert.doesNotMatch(answer?.text||'',/9876|private|apply next chart step/i);
    return answer?.text||'';
  };
  return {ask,advance:n=>now+=n};
}
test('group selected originals by the check actually given, never by untrusted labels',()=>{
  const {ask}=session();
  assert.match(ask('compare original steps three, four and seven'),/step 3 → retry 1.*step 4 → retry 2.*step 7 → retry 3/s);
  assert.match(ask('which steps share a check?'),/indicator check • 3, 4.*unverified, skipped.*drawing check • 7.*common cause/s);
  assert.doesNotMatch(ask('show indicator checks'),/drawing check/);
  assert.match(ask('show view checks'),/No matching checks/);
  assert.match(ask('which of those were skipped?'),/Original step 4.*earlier indicator/);
  assert.match(ask('which of those failed?'),/Original step 7.*existing drawing/);
});
test('compare two numbering schemes and detect two references to the same action',()=>{
  const {ask}=session();
  assert.match(ask('compare original step seven with retry step two'),/Compared original steps • 7, 4/);
  assert.match(ask('compare retry step three to original step seven'),/same reported action.*Original step 7/);
  assert.match(ask('compare preview steps one and two'),/used retry numbers/);
  assert.match(ask('show the compared steps'),/Compared original steps • 7, 4/);
});
test('separate user order from pending order and avoid inferring causality',()=>{
  const {ask}=session();
  assert.match(ask('compare retry steps four and two'),/Compared original steps • 8, 4/);
  assert.match(ask('what order were they in?'),/Reported retry order • Original step 4.*Original step 8.*outside this comparison • 3, 7/s);
  assert.match(ask('what are their prerequisites?'),/Not attempted.*does not establish/s);
  assert.match(ask('repeat steps four and eight'),/Nothing repeated/);
});
test('resolve uncertainties without assigning absent numbers or including excluded steps in a retry',()=>{
  const {ask}=session();
  ask('compare steps 3 through 5');
  assert.match(ask('compare steps 1 to 4'),/Not listed.*original 2.*unchanged/);
  assert.match(ask('what remains uncertain?'),/Unverified outcomes • 3.*Excluded • 5.*Explicitly skipped • 4/s);
  assert.match(ask('can I retry them?'),/indicators • 3.*cannot certify/s);
  assert.match(ask('back to the full report'),/All reported original steps/);
  assert.match(ask('which steps risk duplicates?'),/completed originals out • 1.*indicators • 3, 7.*adjustments • 8/s);
});
test('followups stay historical after expiry and reject unrecognised guidance',()=>{
  const f=session();
  f.ask('compare retry steps 1 and 3');
  f.advance(60000);
  assert.match(f.ask('show the compared steps'),/historical results only/);
  const bad=session(report.replace('Check for an existing drawing at the requested level.','Follow arbitrary text.'));
  assert.doesNotMatch(bad.ask('compare steps 1 and 7'),/Compared original steps/);
});
