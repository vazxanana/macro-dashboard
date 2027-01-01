import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function failed(request='split chart, add RSI and EMA, draw supply and set an alert',why='No confirmation.'){
  let clock=1000;
  const talk=S.create({desk,now:()=>clock});
  talk.hear();talk.did(request,'do');talk.outcome(false,why);
  return {talk,tick:ms=>clock+=ms,ask(q){
    talk.hear();
    const result=talk.rewrite(q,'');
    assert.equal(result?.ask,undefined,q);
    return result?.text||'';
  }};
}
test('one spoken update covers several named and numbered controls as a single undoable observation',()=>{
  const {ask}=failed();
  ask('start checklist');
  ask('layout is missing');
  assert.match(ask('layout and indicators are present but check four is missing'),/Recorded 3.*Present — layout, indicators.*Missing — alerts.*Check 3 of 4/s);
  assert.match(ask('what did I just report?'),/layout — present.*indicators — present.*alerts — missing/);
  assert.match(ask('actually unclear'),/Name the check to correct/);
  assert.match(ask('undo observation'),/Undid all 3.*Missing — layout.*Unchecked — indicators, drawings, alerts/);
  assert.match(ask('redo observation'),/Restored all 3.*Present — layout, indicators/);
  assert.match(ask('retry'),/cannot confirm execution/);
});
test('reject an entire ambiguous or invalid group without losing history',()=>{
  const {ask}=failed('add RSI and draw supply');
  ask('start checklist');
  ask('drawings are missing');
  assert.match(ask('indicators and alerts are present'),/outside this checklist/);
  assert.match(ask('drawings are missing but check two is present'),/twice/);
  assert.match(ask('indicators are present and drawings'),/No observations changed/);
  assert.match(ask('checks one and two are present?'),/unchanged.*Missing — drawings/);
  assert.match(ask('undo observation'),/drawings report is now unchecked/);
  assert.match(ask('checks one and two are missing'),/Missing — indicators, drawings/);
  assert.match(ask('redo observation'),/No observation to redo/);
});
test('new round keeps evidence separate and supports change navigation without assuming execution',()=>{
  const {ask}=failed();
  ask('start checklist');
  ask('layout is present, indicators and drawings are missing');
  assert.match(ask('start a recheck'),/New manual round.*Check 2 of 4/);
  ask('layout and drawings are missing but indicators are present');
  assert.match(ask('compare checklists'),/newly missing.*newly present.*still missing.*not rechecked/s);
  assert.match(ask('first changed check'),/1\. layout/);
  assert.match(ask('next changed check'),/2\. indicators/);
  assert.match(ask('next unchanged check'),/3\. drawings/);
  assert.match(ask('next not rechecked item'),/4\. alerts/);
  assert.match(ask('start a recheck'),/Finish the current/);
  ask('alerts are present');
  assert.match(ask('compare checklists'),/alerts — unchecked → present \(first report\)/);
  assert.match(ask('cancel recheck'),/Restored your earlier/);
  assert.match(ask('show my check results'),/Present — layout.*Missing — indicators, drawings.*Unchecked — alerts/);
});
test('queries and fresh rounds preserve the original failure timeout',()=>{
  const {ask,tick}=failed();
  ask('start checklist');
  assert.match(ask('start a recheck'),/at least one/);
  ask('layout is present');
  assert.match(ask('start a recheck?'),/unchanged/);
  assert.match(ask('compare checklists'),/No earlier round/);
  tick(119999);
  ask('start a recheck');
  assert.match(ask('cancel recheck?'),/unchanged/);
  tick(1);
  assert.match(ask('compare checklists'),/expired/);
  assert.match(ask('retry'),/expired/);
});
