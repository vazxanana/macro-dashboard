import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';

const yes=()=>true,first='K'.repeat(43),second='B'.repeat(43);
function position(action){
  const p=panel(),t=p.trades[2];
  p.state.px=96;
  t.copies.push({...t.copies[0],key:second,lots:0.32,price:101});
  p.state.accounts.push({key:second,tail:'5678',kind:'demo'});
  p.state.results=t.copies.map(c=>action==='half'?{key:c.key,state:'part'}:{key:c.key,state:'moved',stop:c.price});
  return {...p,t};
}

for(const action of ['half','breakeven']){
  test(action+' confirms once and binds the reviewed sizes to their exact account keys',async()=>{
    const {state,run,t,calls}=position(action);
    const r=await run({action,unique:true,side:'sell'});
    assert.ok(r.review?.valid(),r.text);
    assert.match(r.review.title+' '+r.review.button,action==='half'?/half/i:/break[ -]?even|entry/i);
    assert.ok(r.review.lines.some(line=>line.includes(t.ticket)));
    for(const c of t.copies)assert.ok(r.review.lines.some(line=>line.includes(String(c.lots)) && line.includes(String(c.price))));
    assert.deepEqual(state.writes,[]);
    state.results.reverse();
    t.copies.reverse();
    const receipt=r.review.execute(yes);
    await r.review.execute(yes);
    const message=await receipt;
    assert.match(message,action==='half'?/^Reduced 2 of 2/:/^Moved the stop to entry on 2 of 2/);
    assert.doesNotMatch(message,/retry|not verify|check open/i);
    assert.deepEqual(state.writes,[{
      action:'chart-manage',trade:t.ticket,act:action,expectedKeys:[second,first],expectedLots:{[first]:0.15,[second]:0.32}
    }]);
    assert.equal(r.review.valid(),false);
    for(const key of ['chart-book','chart-accounts'])assert.ok(calls.filter(c=>c===key).length>=2);
  });

  test(action+' rejects stale lots, changed entries or stops, and changed account membership',async()=>{
    for(const change of [
      p=>p.t.copies[1].lots/=2,p=>p.t.copies[0].price++,p=>p.t.copies[1].stop++,
      p=>p.t.copies.pop(),p=>p.t.copies[1].state='resting',p=>p.state.accounts[1].kind='live',
      p=>p.state.accounts.pop(),p=>p.state.accounts.push({...p.state.accounts[1]}),
      p=>p.state.data.checkedGroups=false,p=>p.state.expired=true,p=>p.cell.token++
    ]){
      const p=position(action),r=await p.review(action);
      change(p);
      assert.match(await r.review.execute(yes),/Nothing sent/,String(change));
      assert.deepEqual(p.state.writes,[]);
    }
  });

  test(action+' only reviews verified open positions with finite sizes',async()=>{
    for(const change of [
      p=>p.t.copies[1].state='resting',p=>p.state.data.checkedGroups=false,
      p=>p.t.copies[1].lots=0,p=>p.t.copies[0].lots=Infinity,p=>p.t.copies[0].lots='0.15'
    ]){
      const p=position(action);
      change(p);
      assert.equal((await p.review(action)).review,undefined,String(change));
      assert.deepEqual(p.state.writes,[]);
    }
  });

  test(action+' never reports full success for missing, duplicate or unexpected receipts and never retries',async()=>{
    for(const change of [
      s=>s.lost=true,s=>s.results.pop(),s=>s.results[0]=null,s=>s.results[0].key=second,
      s=>s.results[1].key='Z'.repeat(43),s=>s.results[0].state='closed',s=>s.results[1].why='too small'
    ]){
      const p=position(action),r=await p.review(action);
      change(p.state);
      const receipt=await r.review.execute(yes);
      assert.match(receipt,/Check Open and cTrader/,String(change));
      assert.doesNotMatch(receipt,/2 of 2/);
      await r.review.execute(yes);
      assert.equal(p.state.writes.length,1);
    }
  });
}

test('breakeven verifies the stop against each copy’s entry, including different fills',async()=>{
  for(const stop of [undefined,null,'101',100,101.1,NaN]){
    const p=position('breakeven'),r=await p.review('breakeven');
    p.state.results[1].stop=stop;
    assert.match(await r.review.execute(yes),/1 of 2.*Check Open and cTrader/,String(stop));
    assert.equal(p.state.writes.length,1);
  }
});

test('explains known broker refusals without echoing arbitrary broker messages',async()=>{
  for(const [action,why,detail] of [
    ['half','Too small to close half',/too small to split/],
    ['breakeven','Not in profit yet, or the stop is already there',/already at entry/]
  ]){
    const p=position(action),r=await p.review(action);
    p.state.results[0].why=why;
    p.state.results[1].why='untrusted test detail';
    const receipt=await r.review.execute(yes);
    assert.match(receipt,detail);
    assert.doesNotMatch(receipt,/untrusted test detail/);
  }
});

test('conflicts need a fresh review without echoing server details or retrying',async()=>{
  for(const action of ['cancel','close','half','breakeven']){
    for(const status of [409,502]){
      const p=panel(),r=await p.review(action);
      p.state.httpError=status;
      const receipt=await r.review.execute(yes);
      assert.match(receipt,status===409?/another request.*Check Open and cTrader.*fresh review/:/could not verify/);
      assert.doesNotMatch(receipt,/untrusted|Nothing sent|Confirmed|Reduced|Cancelled|Closed|Moved/);
      await r.review.execute(yes);
      assert.equal(p.state.writes.length,1);
      assert.equal(r.review.valid(),false);
    }
  }
});

test('a previous half-close request for one copy does not imply that copy changed',async()=>{
  const p=position('half'),r=await p.review('half');
  p.state.results[0].why='This size was already reviewed. Check Open before trying again.';
  const receipt=await r.review.execute(yes);
  assert.match(receipt,/Confirmed 1 of 2.*Check Open and cTrader.*already requested/);
  assert.doesNotMatch(receipt,/Reduced 2 of 2/);
  assert.equal(p.state.writes.length,1);
});
