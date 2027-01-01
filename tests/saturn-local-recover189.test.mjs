import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function fixture(){
 let at=1000;
 const t=S.create({desk,now:()=>at});
 t.hear();
 const ask=q=>{t.hear();return t.rewrite(q,'');};
 const review=q=>{const result=ask(q);assert.equal(result?.ask,undefined,q);return result?.text||'';};
 const read=(error,market='gold')=>{
  t.did('quote private_request_91','read',{intent:'price',market});
  t.outcome(!error,error);
 };
 const retry=(error,market)=>{assert.equal(ask('try again')?.ask,'quote private_request_91');read(error,market);};
 return {read,retry,review,ask,t,set:n=>{at=n;}};
}
test('report an observed blocker, correct it, and avoid rechecking a completed item',()=>{
 const {read,retry,review}=fixture();
 read('network timeout');retry('offline');
 assert.match(review('what next?'),/connection signal repeated/);
 assert.match(review('my other feeds are updating'),/other feeds — clear.*network connection/s);
 assert.match(review('the connection is down'),/Pause retries.*problem with connection/);
 assert.match(review('should we keep retrying?'),/last 2 attempts.*Pause retries/s);
 assert.match(review('actually my connection is now working'),/Updated your report.*All suggested checks/s);
 assert.match(review('what should I avoid repeating?'),/instead of repeating/);
 assert.match(review('show my retry findings'),/other feeds — clear.*connection — clear/s);
});
test('questions do not record findings and unrelated fields are rejected',()=>{
 const {read,review}=fixture();
 read('stale quote');
 assert.match(review('my connection is working'),/current report concerns freshness.*Nothing changed/);
 assert.match(review('the timestamp is stale?'),/not recorded.*Nothing changed/);
 assert.match(review("I'm not sure about the timestamp"),/Still uncertain.*update time/);
 assert.match(review('what should I do next?'),/Still uncertain/);
 assert.match(review('the last update is current'),/Next unchecked item.*another quote/);
 assert.match(review('the other quote is current'),/All suggested checks/);
});
test('notice a returning signal and apply findings only to the relevant category',()=>{
 const {read,retry,review}=fixture();
 read('offline');review('connection is down');
 retry('access denied');
 assert.match(review('what should we do differently?'),/account owner/);
 assert.doesNotMatch(review('show retry plan'),/problem with connection/);
 retry('network timeout');
 assert.match(review('am I stuck in a loop?'),/connection signal returned.*problem with connection after attempt 1/s);
});
test('check effects are evidence about sequence, never a causal attribution',()=>{
 const {read,retry,review}=fixture();
 read('candles unavailable');review('replay is on');
 retry('missing candles');review('replay mode is off');
 retry('');
 assert.match(review('which checks were repeated?'),/same signal on next attempt.*next attempt succeeded.*Repeated check • replay after attempts 1, 2.*cannot establish the cause.*No further retry/s);
 assert.match(review('replay is on'),/cannot add a finding/);
});
test('support summary excludes raw words, and clearing labels preserves the provider wait',()=>{
 const {read,retry,review}=fixture();
 read('timeout secret_123');review('other feeds are working');
 retry('429 secret_456. Retry after 30 seconds.');
 const note=review('summarize my retries for support');
 assert.match(note,/Nothing sent.*1 connection → 2 rate limit.*30 more seconds/s);
 assert.doesNotMatch(note,/secret|private_request|gold/i);
 assert.match(review('clear my retry findings?'),/Nothing changed/);
 assert.match(review('clear my retry findings'),/Cleared finding labels/);
 assert.match(review('show my retry findings'),/No matching checks/);
 assert.match(review('try again'),/30 more seconds/);
});
test('review expires and a changed market starts a separate history',()=>{
 const {read,retry,review,set}=fixture();
 read('offline');review('connection is down');set(121000);
 assert.match(review('show retry plan'),/expired/);
 set(1500);assert.match(review('show retry findings'),/expired/);
 retry('offline','silver');
 assert.match(review('show retry findings'),/No matching checks/);
});
test('undo and forget also remove finding labels while unclear errors stay unclassified',()=>{
 const {read,retry,review}=fixture();
 read('offline');review('my internet is down');
 review('undo my last reported check');
 assert.doesNotMatch(review('show retry findings'),/connection — problem/);
 review('other feeds are updating');review('forget my reported checks');
 assert.match(review('show retry findings'),/No matching checks/);
 retry('unrecognized message');retry('another unrecognized message');
 assert.match(review('show retry plan'),/cannot tell if this is the same failure/);
});
