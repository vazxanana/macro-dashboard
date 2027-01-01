import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function failure(request='open gold, add EMA 20, draw supply and add RSI'){
  let clock=1000;
  const talk=S.create({desk,now:()=>clock});
  talk.hear();talk.did(request,'do');
  talk.outcome(false,'Setup stopped.\nChart recovery • Completed chart steps 1, 3. Leave these out of the retry. Say “show chart recovery report” for original numbers or “show chart recovery prerequisites” for the next safe order.\nSay “preview unfinished chart steps” within two minutes to review 2 unfinished chart actions.');
  return {ask(q){talk.hear();const reply=talk.rewrite(q,'');assert.equal(reply?.ask,undefined);return reply?.text||'';},tick(n){clock+=n;},talk};
}
test('original step questions retain their reference without inventing failures',()=>{
  const {ask}=failure();
  assert.match(ask('why did step two fail?'),/can’t tell whether it ran.*explain chart recovery step 2/);
  assert.match(ask('what blocked it?'),/step 2/i);
  assert.match(ask('did step number three work?'),/step 3 as completed/);
  assert.match(ask('should I retry that one?'),/Leave it out/);
  assert.match(ask('which step numbers should I use?'),/Original numbers.*Retry numbers/);
});
test('inspection and preview suggestions never start the requested actions',()=>{
  const {ask}=failure();
  for(const [q,hint] of [
    ['what failed and why?','explain unfinished chart steps'],
    ['what warnings are there?','audit chart recovery warnings'],
    ['how can I retry only the failed steps?','preview failed chart actions only'],
    ['retry only drawings','preview unfinished drawings only'],
    ['resume without saving','preview unfinished chart steps without saves'],
    ['retry without changing the view','preview unfinished chart steps without view changes'],
    ['resume one step at a time','preview chart recovery step by step']
  ])assert.ok(ask(q).includes('“'+hint+'”'),q);
});
test('questions never extend the original recovery window and rollback cannot revive it',()=>{
  const f=failure();
  f.tick(119999);assert.match(f.ask('does the chart still match?'),/summarize unfinished chart steps/);
  f.tick(1);assert.match(f.ask('what next?'),/expired/);
  f.tick(-1000);assert.doesNotMatch(f.ask('retry only indicators'),/preview unfinished/);
  assert.match(f.ask('which steps worked?'),/1, 3.*expired/);
});
test('reset and private commands leave no recoverable step context',()=>{
  const f=failure();f.ask('what about step two?');f.talk.reset();
  assert.doesNotMatch(f.ask('what blocked it?'),/chart recovery/);
  assert.doesNotMatch(failure('remember my private note').ask('why did step 2 fail?'),/original entry|private note|step 2/);
});
