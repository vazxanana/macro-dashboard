import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function fixture(){
  let now=1000;
  const talk=S.create({desk,now:()=>now});
  talk.hear();talk.did('open gold, add EMA, draw supply and add RSI','do');
  talk.outcome(false,'Some steps stopped.\nChart recovery • Completed chart steps 1, 3. Leave these out of the retry. Say “show chart recovery report” for original numbers or “show chart recovery prerequisites” for the next safe order.\nSay “preview unfinished chart steps” within two minutes to review 2 unfinished chart actions.');
  return {ask(q){talk.hear(); const reply=talk.rewrite(q,'');assert.equal(reply?.ask,undefined);return reply?.text||'';},clock(t){now=t;},talk};
}

test('spoken lists separate positive evidence from unknown original numbers',()=>{
  const {ask}=fixture();
  assert.match(ask('did steps three, two and one work?'),/Confirmed original steps — 3, 1.*Unconfirmed original numbers — 2.*full report counted 2/);
  assert.match(ask('retry them'),/haven’t repeated anything.*prerequisites/);
  assert.match(ask('first unconfirmed step'),/Step 2 wasn’t listed.*explain chart recovery step 2/);
  assert.match(ask('should I retry that one?'),/can’t tell whether it ran/);
  assert.match(ask('next confirmed step'),/step 1 as completed/);
  assert.match(ask('previous selected step'),/Step 2 wasn’t listed/);
});
test('unconfirmed navigation never infers missing step numbers from the count',()=>{
  const {ask}=fixture();
  assert.match(ask('next uncertain step'),/Choose original numbers/);
  assert.match(ask('compare steps 1 through 5'),/Unconfirmed original numbers — 2, 4, 5/);
  assert.match(ask('last unconfirmed step'),/Step 5 wasn’t listed/);
  assert.match(ask('next unconfirmed step'),/unchanged/);
  assert.match(ask('previous unconfirmed step'),/Step 4 wasn’t listed/);
});
test('bad ranges and retry numbers cannot overwrite the original selection',()=>{
  const {ask}=fixture();
  assert.match(ask('compare steps 1 and 3'),/Leave them out/);
  for(const q of ['retry steps 4 to 2','compare steps 1 and 1','review steps 1 to 99'])
    assert.match(ask(q),/Nothing repeated/);
  assert.match(ask('compare retry steps 1 and 2'),/Retry numbers are local/);
  assert.match(ask('show the step comparison'),/Confirmed original steps — 1, 3/);
});
test('expiry is sticky and reset removes selection memory',()=>{
  const {ask,clock,talk}=fixture();
  ask('compare steps 1 to 4');
  clock(121000);
  assert.match(ask('next uncertain step'),/expired/);
  clock(1100);
  assert.doesNotMatch(ask('which of those are safe to retry?'),/prerequisites/);
  talk.reset();
  assert.doesNotMatch(ask('repeat the step comparison'),/Confirmed original steps/);
});
