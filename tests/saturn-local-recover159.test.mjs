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

test('trace return of a reported problem across changes, inspect old signals without retrying',()=>{
  const {review,read,retry}=fixture();
  read('Network timeout for private_account_42');
  retry('Access denied');
  retry('Connection unavailable');
  assert.match(review('what changed between attempts?'),/1 connection → 2 access → 3 connection.*Seen again after a change • connection/);
  assert.match(review('explain attempt two'),/Attempt 2 of 3 • access.*Latest result • connection/);
  assert.match(review('what should I check for that attempt?'),/account owner/);
  assert.doesNotMatch(review('previous attempt'),/private_account_42/);
  assert.match(review('next attempt'),/Attempt 2 of 3/);
  retry('');
  assert.match(review('show retry history'),/4 success/);
  assert.match(review('when can we retry?'),/succeeded/);
});

test('honor explicit relative wait, questions and early retries do not restart the timer',()=>{
  const {review,read,retry,set}=fixture();
  read('429 Too many requests. Retry after 2 minutes.');
  set(1550);
  assert.match(review('what next?'),/120 more seconds/);
  set(120999);
  assert.match(review('retry'),/1 more second before retrying/);
  set(121000);
  assert.match(review('try again?'),/wait has elapsed/);
  retry('Offline');
  assert.match(review('show retry history'),/1 rate limit → 2 connection/);
  assert.match(review('how many tries?'),/2 failed/);
});

test('ambiguous, truncated or time-reversed reports do not invent a deadline',()=>{
  for(const reason of ['429. Retry after 12','429. Retry after 11:00','429. Retry after 1 minute and 5 seconds','429. '+'x'.repeat(250)+' Wait 1 minute.']){
    const {read,review}=fixture();
    read(reason);
    assert.match(review('when can I retry?'),/no clear retry interval/);
  }
  const {read,review,set}=fixture();
  read('Rate limited. Wait 3 seconds.');
  set(2000);review('is the wait over?');
  set(1500);assert.match(review('retry'),/clock changed/);
});

test('bound retry trail, expire details and discard them if implicit market changes',()=>{
  const {read,retry,review,set}=fixture();
  read('offline');
  for(let i=0;i<9;i++)retry('stale');
  assert.match(review('show attempt history'),/Latest eight only.*3 freshness/);
  assert.match(review('first attempt'),/3 through 10/);
  assert.match(review('explain latest attempt'),/Attempt 10/);
  set(121000);assert.match(review('previous attempt'),/expired/);
  retry('access denied','silver');
  assert.match(review('show retry history'),/1 access/);
  assert.doesNotMatch(review('show retry history'),/freshness/);
});

test('planner outage shares wait behavior but failed page actions do not acquire retry chains',()=>{
  const {t,review,set,ask}=fixture();
  t.outcome(false,'429. Try again in 5 seconds.','explain this setup');
  assert.match(review('retry'),/5 more seconds/);
  set(6000);
  assert.equal(ask('retry').ask,'explain this setup');
  t.did('add EMA 20','do');t.outcome(false,'429. Retry after 5 seconds.');
  assert.match(review('try again'),/part of it may already have happened/);
  assert.doesNotMatch(review('show retry history'),/rate limit|setup/);
});
