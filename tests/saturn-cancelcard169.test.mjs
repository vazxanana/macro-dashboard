import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';

const yes=()=>true;
test('only confirmation sends the selected ticket and exact expected keys once',async()=>{
 for(const action of ['cancel','close']){
  const {state,review,trades,calls}=panel();
  const t=trades[action==='close'?2:0];
  t.copies.push({...t.copies[0],key:'B'.repeat(43)});
  state.accounts.push({key:'B'.repeat(43),tail:'5678',kind:'demo'});
  const r=await review(action);
  assert.ok(r.review.valid(),r.text);
  assert.equal(state.writes.length,0);
  assert.ok(r.review.lines.some(line=>line.includes(t.ticket)));
  const first=r.review.execute(yes);
  await r.review.execute(yes);
  assert.match(await first,action==='cancel'?/Cancelled 2/:/Closed 2/);
  assert.deepEqual(state.writes,[{action:'chart-manage',trade:t.ticket,act:action==='close'?'close-open':'cancel',expectedKeys:['B'.repeat(43),'K'.repeat(43)]}]);
  assert.equal(r.review.valid(),false);
  assert.ok(calls.filter(c=>c==='chart-book').length>=2);
  assert.ok(calls.filter(c=>c==='chart-accounts').length>=2);
 }
});
test('changes to any reviewed copy, status, account or ticket stop the write',async()=>{
 for(const change of [
  (t,s)=>s.data.incomplete=true,(t,s)=>s.data.bad.push('bad'),(t,s)=>s.data.checkedGroups=false,
  (t,s)=>s.data.trades.push({...t}),(t,s)=>s.accounts[0].kind='live',(t,s)=>s.accounts.length=0,
  (t,s)=>s.accounts.push({...s.accounts[0]}),t=>t.at++,t=>t.market='eth',t=>t.side='sell',t=>t.kind='stop',
  t=>t.copies[0].state='open',t=>t.copies[0].price++,t=>t.copies[0].stop++,t=>t.copies[0].target++,
  t=>t.copies[0].lots=1,t=>t.copies[0].key='B'.repeat(43),t=>t.copies.push({...t.copies[0]})
 ]){
  const p=panel(),r=await p.review();
  change(p.trades[0],p.state);
  assert.match(await r.review.execute(yes),/Nothing sent/,String(change));
  assert.equal(p.state.writes.length,0);
 }
});
test('hidden or expired review, second chat request, changed panel and post-read changes stop execution',async()=>{
 for(const change of [p=>p.state.expired=true,p=>p.cell.token++,p=>p.state.key='eth',p=>p.cell.replay=true,p=>p.state.dismissed=true]){
  const p=panel(),r=await p.review();
  let resume;p.state.pending=new Promise(resolve=>resume=resolve);
  const sent=r.review.execute(()=>!p.state.dismissed);
  change(p);resume();
  assert.match(await sent,/Nothing sent/);
  assert.equal(p.state.writes.length,0);
 }
 const p=panel(),r=await p.review();
 await p.review();assert.equal(r.review.valid(),false);
 assert.equal(p.state.writes.length,0);
});
test('unknown responses and unverified copies never claim completion or retry',async()=>{
 for(const results of [null,[],[{key:'K'.repeat(43),state:'open',why:'filled'}],[{key:'Y'.repeat(43),state:'cancelled'}]]){
  const p=panel(),r=await p.review();
  p.state.results=results;p.state.lost=results===null;
  assert.match(await r.review.execute(yes),/Check Open and cTrader/);
  await r.review.execute(yes);
  assert.equal(p.state.writes.length,1);
 }
});
test('no inline confirmation without a complete checked book or on unsupported actions',async()=>{
 const p=panel();p.state.data.checkedGroups=false;
 assert.equal((await p.review()).review,undefined);
 const other=panel();
 assert.equal((await other.run({action:'modify',ticket:other.trades[2].ticket,target:85})).review,undefined);
 assert.equal(other.state.writes.length,0);
});
