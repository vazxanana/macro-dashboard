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
test('spoken corrections target the last report even after automatic and explicit navigation',()=>{
  const {ask}=failed();
  ask('start the manual checklist');
  assert.match(ask('it is missing'),/Check 2 of 4/);
  assert.match(ask('show the drawings check'),/Check 3 of 4/);
  assert.match(ask('what did I just report?'),/check 1 .*layout.*missing/);
  assert.match(ask('no, I meant present'),/layout as present.*Check 2/);
  assert.match(ask('the indicators are partly there'),/indicators as unclear/);
  assert.match(ask('show my check results'),/Present — layout.*Uncertain — indicators.*Unchecked — drawings, alerts/);
  assert.match(ask('retry'),/cannot confirm execution/);
});
test('filtered navigation uses original numbers and respects boundaries',()=>{
  const {ask}=failed();
  ask('start checklist');
  ask('alerts are missing');
  ask('indicators are uncertain');
  assert.match(ask('list unresolved checks'),/1\. layout, 2\. indicators, 3\. drawings/);
  assert.match(ask('first missing check'),/Check 4 of 4/);
  assert.match(ask('previous unchecked item'),/Check 3 of 4/);
  assert.match(ask('next unchecked item'),/kept your selection/);
  assert.match(ask('previous uncertain check'),/Check 2 of 4/);
  assert.match(ask('next missing item'),/Check 4 of 4/);
});
test('undo and redo change only the observation and a replacement retires redo',()=>{
  const {ask}=failed();
  ask('start checklist');
  ask('layout is missing');
  ask('actually present');
  assert.match(ask('undo observation'),/layout report is now missing/);
  assert.match(ask('redo observation'),/layout report is now present/);
  ask('undo observation');
  ask('actually unclear');
  assert.match(ask('redo observation'),/No observation to redo/);
  assert.match(ask('undo observation'),/now missing/);
  assert.match(ask('undo observation'),/now unchecked/);
  assert.match(ask('what did I just report?'),/No manual reports/);
});
test('questions and out of scope claims cannot alter reports or extend the failure window',()=>{
  const {ask,tick}=failed('draw supply and add RSI');
  ask('start checklist');
  ask('drawings are missing');
  assert.match(ask('alerts are present'),/outside this checklist/);
  for(const q of ['it is present?', 'clear my check results?', 'undo observation?', 'actually present?']){
    assert.match(ask(q),/unchanged.*Missing — drawings.*Unchecked — indicators/);
  }
  tick(120000);
  assert.match(ask('undo observation'),/expired/);
  assert.match(ask('resume checklist'),/expired/);
});
