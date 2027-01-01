import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function fixture(){
 let at=1000;
 const t=S.create({desk,now:()=>at});
 const ask=q=>{t.hear();return t.rewrite(q,'');};
 const review=q=>{const result=ask(q);assert.equal(result?.ask,undefined,q);return result?.text||'';};
 const read=error=>{
  t.did('quote private_request_91','read',{intent:'price',market:'gold'});
  t.outcome(!error,error);
 };
 const retry=error=>{assert.equal(ask('try again')?.ask,'quote private_request_91');read(error);};
 t.hear();read('network timeout secret_912');
 return {review,retry,set:n=>{at=n;}};
}
test('compare after-check reports across a bounded range and preserve selection on an invalid range',()=>{
 const {review,retry}=fixture();
 review('connection is down');retry('offline');
 review('connection is working');retry('connection');
 review('connection is down');retry('access denied');
 const report=review('compare findings after attempts one and three');
 assert.match(report,/after 1 \(connection\) problem.*after 2 \(connection\) clear.*after 3 \(connection\) problem.*Returned to the first.*outside this window • access/s);
 assert.doesNotMatch(report,/secret|private_request|gold/);
 assert.match(review('compare checks for attempts three and two'),/Selection unchanged/);
 assert.match(review('compare my checks between them'),/attempts 1 through 3/);
 assert.match(review('what did I check after that attempt?'),/After attempt 3.*attempt 4 reported access/s);
});
test('separate checks with changed results from stable and unstated outcomes',()=>{
 const {review,retry}=fixture();
 review('connection is down');review('my other feeds are working');
 retry('timeout');
 review('connection is working');review('other feeds are updating');
 const changed=review('which checks changed?');
 assert.match(changed,/connection • .*Reported result changed/);
 assert.doesNotMatch(changed,/other feeds/);
 const same=review('which checks stayed the same?');
 assert.match(same,/other feeds • .*Same reported result/);
 assert.doesNotMatch(same,/connection •/);
 retry('offline');review('I checked my connection');
 assert.match(review('which checks are missing results?'),/after 3 .*result unstated/);
});
test('reporting a bare check does not clear a blocker, explicit correction does',()=>{
 const {review,retry}=fixture();
 review('my connection is down');retry('offline');
 assert.match(review('I checked it'),/Pause retries.*after attempt 1/);
 assert.match(review('why that recommendation?'),/connection • problem after attempt 1.*Pause retries/s);
 review('my connection is working');
 assert.match(review('what remains unresolved?'),/connection • clear after attempt 2.*Next unchecked item.*another desk feed/s);
 review('other feeds are down');
 assert.match(review('I checked it'),/Name the specific item/);
});
test('trace a single check and inspect the last observation before success without inferring a cause',()=>{
 const {review,retry}=fixture();
 review('my connection is down');retry('offline');
 assert.match(review('what changed before it worked?'),/No successful attempt/);
 review('connection is working');retry('');
 assert.match(review('trace my network across attempts'),/attempt 2 reported connection.*attempt 3 reported success.*does not establish.*No retry is needed/s);
 const before=review('what did I check just before it worked?');
 assert.match(before,/After attempt 2.*connection.*clear.*attempt 3 reported success/s);
 assert.doesNotMatch(before,/after 1 /);
});
test('distinguish recurrence from a consecutive run, never invent elapsed time',()=>{
 const {review,retry}=fixture();
 retry('access denied');retry('network timeout');retry('offline');
 assert.match(review('when did this issue start?'),/attempt 1.*3 through 4.*not elapsed failure time/);
 retry('unknown');retry('unknown');
 assert.match(review('how long has this been failing?'),/No classified signal/);
});
test('provider waits and expiry survive follow-up navigation',()=>{
 const {review,retry,set}=fixture();
 review('I checked connection');retry('429. Wait 30 seconds.');
 set(5000);
 assert.match(review('list findings for attempt one'),/26 more seconds/);
 assert.match(review('what evidence supports that recommendation?'),/rate limit.*26 more seconds/s);
 set(121000);assert.match(review('trace connection'),/expired/);
 set(1300);assert.match(review('show findings for the latest attempt'),/expired/);
});
