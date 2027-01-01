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
test('inspect each family once and preserve uncertainty without repeating anything',()=>{
  const {ask}=failed();
  assert.match(ask('what next?'),/walk me through the checks/);
  assert.match(ask('walk me through the checks'),/Check 1 of 4 .*layout/);
  assert.match(ask('it’s present'),/Check 2 of 4 .*indicators/);
  assert.match(ask("I can't tell"),/Check 3 of 4 .*drawings/);
  assert.match(ask("it's missing"),/Check 4 of 4 .*alerts/);
  assert.match(ask('it is already there'),/Present — layout, alerts.*Missing — drawings.*Uncertain — indicators/);
  for(const q of ['retry','retry only the missing items','again']){
    assert.match(ask(q),/cannot confirm execution.*Missing — drawings/);
  }
  assert.match(ask('did you do it?'),/not as far as I can confirm/);
});
test('direct corrections and navigation never turn a manual report into a receipt',()=>{
  const {ask}=failed();
  ask('start the recovery checklist');
  assert.match(ask('last check'),/Check 4 of 4/);
  assert.match(ask('next check'),/unchanged/);
  assert.match(ask('previous check'),/Check 3 of 4/);
  assert.match(ask('check three is missing'),/Check 1 of 4/);
  assert.match(ask('show check number three'),/reported it as missing/);
  ask('check 3 is present');
  assert.match(ask('what’s left to check?'),/Present — drawings.*Unchecked — layout, indicators, alerts/);
  assert.match(ask('clear my check results'),/Cleared/);
  ask('start the checklist');
  assert.match(ask('show my check results'),/Unchecked — layout, indicators, drawings, alerts/);
});
test('manual recovery time is anchored to the failed request, including after clock rollback',()=>{
  const {ask,tick}=failed();
  tick(119999);assert.match(ask('start the manual checklist'),/Check 1/);
  tick(1);assert.match(ask('it looks present'),/expired/);
  tick(-500);assert.match(ask('resume the checklist'),/expired/);
  assert.match(ask('again'),/expired/);
});
test('private, order and itemised failures do not become manual checklists',()=>{
  const receipt='Stopped.\nChart recovery • Completed chart steps 1. Leave these out of the retry. Say “show chart recovery report” for original numbers or “show chart recovery prerequisites” for the next safe order.\nSay “preview unfinished chart steps” within two minutes to review 1 unfinished chart action.';
  for(const p of [failed('remember the private RSI secret'),failed('place an order and draw supply'),failed('split chart then draw supply',receipt)]){
    assert.doesNotMatch(p.ask('walk me through the checks'),/Check 1 of|secret/);
  }
  assert.match(failed('place an order and draw supply').ask('what next?'),/broker/);
  assert.match(failed('draw supply').ask('repeat that'),/haven’t repeated/);
});
