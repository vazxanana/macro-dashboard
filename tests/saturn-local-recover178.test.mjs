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
test('follow reported checks through recurring failures and success without claiming a cause',()=>{
  const {read,review,retry}=fixture();
  read('offline private_42');
  assert.match(review('I checked other feeds'),/Remaining check • Check your network/);
  assert.match(review('I checked other feeds'),/Already reported after attempt 1/);
  retry('network timeout');
  assert.match(review('what now'),/Already reported for connection • other feeds.*Remaining check • Check your network/s);
  review('I checked my connection');
  assert.match(review('what else should I check next'),/No new check/);
  retry('');
  const result=review('what helped last time?');
  assert.match(result,/other feeds • same signal on attempt 2.*connection • attempt 3 succeeded.*cannot establish.*No retry is needed/s);
  assert.doesNotMatch(result,/private_42/);
});
test('correct reported checks and preserve wait restrictions',()=>{
  const {read,review}=fixture();
  read('429. Wait 15 seconds.');
  assert.match(review('I checked the rate limit?'),/Nothing changed/);
  assert.match(review('what did I check'),/No manual checks/);
  assert.match(review('I checked the provider limit'),/15 more seconds/);
  assert.match(review('I did not check the provider limit'),/Removed your report/);
  review('I checked the provider limit');
  assert.match(review('undo last reported check'),/Removed your report/);
  review('I checked the provider limit');
  assert.match(review('forget reported checks?'),/Nothing changed/);
  assert.match(review('what helped'),/no later attempt yet/);
  review('forget reported checks');
  assert.match(review('try again'),/15 more seconds/);
});
test('advice follows the new signal and does not carry expired or unrelated observations',()=>{
  const {read,review,retry,set}=fixture();
  read('offline');review('I checked other feeds');retry('permission');
  assert.match(review('what did I already check'),/reported access.*Confirm data access/s);
  review('I checked access');
  set(121000);assert.match(review('what helped'),/expired/);
  retry('permission');
  assert.match(review('what did I check'),/No manual checks/);
  review('I checked access');retry('permission','silver');
  assert.match(review('what did I check'),/No manual checks/);
});
