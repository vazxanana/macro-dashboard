import {test} from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function fixture(){
  let time=1000;
  const t=S.create({desk,now:()=>time});
  t.hear();
  const ask=q=>{t.hear();return t.rewrite(q,'');};
  const review=q=>{const a=ask(q);assert.equal(a?.ask,undefined,q);return a?.text||'';};
  const read=(reason,market='gold')=>{
    t.did('latest quote','read',{intent:'price',market});
    t.outcome(!reason,reason);
  };
  const retry=(reason,market)=>{assert.equal(ask('try again').ask,'latest quote');read(reason,market);};
  return {t,ask,review,read,retry,set:n=>{time=n;}};
}

test('compare failures in sequence, correct either end and inspect the revised endpoint',()=>{
  const {read,retry,review}=fixture();
  read('offline private_42');retry('Access denied');retry('Network timeout');retry('stale');
  assert.match(review('compare attempts one and three'),/1 connection → 2 access → 3 connection.*returned.*Latest result • freshness/);
  assert.match(review('I meant attempt four?'),/Preview only.*1 to 4.*unchanged/);
  assert.match(review('show my retry comparison'),/1 to 3/);
  assert.match(review('I meant attempt two, not attempt one'),/2 to 3.*category changed/);
  assert.match(review('I meant attempt four'),/2 to 4/);
  assert.match(review('what should I check for that attempt?'),/last update time/);
  assert.match(review('I meant attempt one'),/selection is unchanged/);
  assert.match(review('repeat my attempt comparison'),/2 to 4/);
  assert.doesNotMatch(review('show my retry checks'),/private_42/);
});
test('rank ties while keeping the latest explicit wait first and no automatic retry',()=>{
  const {read,retry,review,set}=fixture();
  read('offline');retry('permission');retry('offline');retry('access denied');retry('429. Wait 15 seconds.');
  set(4300);
  assert.match(review('what keeps failing?'),/access, connection.*2 each.*rate limit • attempt 5.*12 more seconds.*access • attempts 2, 4.*connection • attempts 1, 3/s);
  assert.match(review('try again'),/12 more seconds/);
  set(16000);retry('');
  assert.match(review('what should I check first?'),/Attempt 6 succeeded/);
  assert.match(review('compare the last two attempts'),/succeeded on attempt 6/);
});
test('unclear attempts and restricted history do not invent continuity',()=>{
  const {read,retry,review,set}=fixture();
  read('offline');retry('unknown');retry('timeout');
  assert.match(review('compare the first and latest attempts'),/unclear/);
  for(let i=0;i<6;i++)retry('connection');
  assert.match(review('compare attempts 1 and 9'),/2 through 9/);
  review('explain attempt three');
  assert.match(review('compare that attempt with the latest'),/All 7 reports share/);
  assert.match(review('rank retry checks'),/Latest eight attempts only/);
  set(121000);assert.match(review('show my retry comparison'),/expired/);
  set(5000);assert.match(review('what keeps failing'),/expired/);
});
