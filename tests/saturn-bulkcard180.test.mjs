import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';

const yes=()=>true;
const primary='K'.repeat(43),secondary='B'.repeat(43);
const request=(p,mode='cancel',scope='chart')=>p.run({action:'bulk',mode,scope});
async function card(p,...args){
 const result=await request(p,...args);
 assert.ok(result.review?.valid(),result.text);
 return result.review;
}
function addCopy(p){
 p.state.accounts.push({key:secondary,tail:'5678',kind:'demo'});
 p.trades[0].copies.push({...p.trades[0].copies[0],key:secondary});
}
function receipt(trades,{trade,expectedKeys}){
 const t=trades.find(t=>t.ticket===trade);
 return expectedKeys.map(key=>({key,state:t.copies.find(c=>c.key===key).state==='resting'?'cancelled':'closed'}));
}

test('group review only sends the displayed tickets and exact copies after a single confirmation',async()=>{
 for(const [mode,scope,act,selected] of [
  ['cancel','chart','cancel',[0,1]],['cancel','all','cancel',[0,1,3]],
  ['positions','chart','close-open',[2]],['flatten','chart','close',[0,1,2]],
  ['flatten','all','close',[0,1,2,3]]
 ]){
  const p=panel(),{state,trades,calls}=p;
  addCopy(p);
  state.results=body=>receipt(trades,body);
  const review=await card(p,mode,scope);
  assert.deepEqual(state.writes,[]);
  const details=review.lines.join(' ');
  for(const [i,t] of trades.entries())assert.equal(details.includes(t.ticket),selected.includes(i),mode+' '+scope);
  assert.ok(!details.includes(primary)&&!details.includes(secondary));
  const expected=selected.map(i=>({action:'chart-manage',trade:trades[i].ticket,act,expectedKeys:i?[primary]:[secondary,primary]}));
  const first=review.execute(yes);
  await review.execute(yes);
  const text=await first;
  assert.deepEqual(state.writes,expected);
  assert.match(text,/confirm|cancelled|closed|complet/i);
  assert.doesNotMatch(text,/unknown|stopped|unverified|could not|nothing sent/i);
  assert.equal(review.valid(),false);
  await review.execute(yes);
  assert.deepEqual(state.writes,expected);
  const beforeWrite=calls.slice(0,calls.indexOf('chart-manage'));
  for(const action of ['chart-book','chart-accounts'])
   assert.ok(beforeWrite.filter(a=>a===action).length>=2,action+' must be checked again before writing');
 }
});

test('no actionable card for incomplete, mixed-state or unverified demo orders',async()=>{
 for(const change of [
  p=>p.state.data.checkedGroups=false,p=>p.state.data.bad.push('offline'),p=>p.state.data.incomplete=true,
  p=>p.trades.length=0,p=>p.trades.push(p.trades[0]),p=>p.trades[0].copies.push(p.trades[0].copies[0]),
  p=>p.state.accounts[0].kind='live',p=>p.state.accounts.push(p.state.accounts[0]),p=>p.state.accounts.length=0,
  p=>{addCopy(p);p.trades[0].copies[1].state='open';}
 ]){
  const p=panel();change(p);
  const result=await request(p);
  assert.ok(!result.review?.valid(),String(change));
  assert.deepEqual(p.state.writes,[]);
 }
});

test('the complete group and all reviewed accounts must still match after confirmation',async()=>{
 for(const change of [
  p=>p.state.data.incomplete=true,p=>p.state.data.checkedGroups=false,p=>p.state.data.bad.push('offline'),
  p=>p.trades.shift(),p=>p.trades.push({...p.trades[0],ticket:'E'.repeat(16)}),
  p=>p.trades[1].at++,p=>p.trades[1].market='eth',p=>p.trades[1].kind='stop',p=>p.trades[1].side='sell',
  p=>p.trades[1].copies[0].state='open',p=>p.trades[1].copies[0].lots++,
  p=>p.trades[1].copies[0].price++,p=>p.trades[1].copies[0].stop++,p=>p.trades[1].copies[0].target++,
  p=>p.trades[1].copies[0].key=secondary,p=>p.trades[1].copies.push({...p.trades[1].copies[0],key:secondary}),
  p=>p.state.accounts[0].kind='live',p=>p.state.accounts.length=0,p=>p.state.accounts.push(p.state.accounts[0])
 ]){
  const p=panel();addCopy(p);
  const review=await card(p);
  change(p);
  await review.execute(yes);
  assert.deepEqual(p.state.writes,[],String(change));
 }
});

test('expired, disconnected or replaced reviews cannot submit even while awaiting fresh data',async()=>{
 for(const change of [p=>p.state.expired=true,p=>p.cell.token++,p=>p.state.key='eth',p=>p.cell.replay=true,
   p=>p.cell.stale=true,p=>p.cell.past=true,p=>p.state.dismissed=true]){
  const p=panel(),review=await card(p);
  let resume;
  p.state.pending=new Promise(resolve=>resume=resolve);
  const sent=review.execute(()=>!p.state.dismissed);
  change(p);resume();
  await sent;
  assert.deepEqual(p.state.writes,[],String(change));
 }
 const p=panel(),review=await card(p);
 await request(p,'positions');
 assert.equal(review.valid(),false);
 await review.execute(yes);
 assert.deepEqual(p.state.writes,[]);
});

test('failed or ambiguous responses stop the group immediately without retrying a ticket',async()=>{
 for(const results of [null,[],[{key:primary,state:'cancelled'}],
  [{key:primary,state:'cancelled'},{key:primary,state:'cancelled'}],
  [{key:primary,state:'cancelled'},{key:secondary,state:'closed'}],
  [{key:primary,state:'cancelled'},{key:secondary,state:'cancelled',why:'already filled'}]]){
  const p=panel();addCopy(p);
  const review=await card(p);
  p.state.lost=results===null;p.state.results=results;
  const message=await review.execute(yes);
  assert.match(message,/stopped|check open|could not verify/i);
  await review.execute(yes);
  assert.deepEqual(p.state.writes.map(w=>w.trade),[p.trades[0].ticket]);
 }
});

test('a later failure reports partial progress and never attempts subsequent tickets',async()=>{
 const p=panel(),review=await card(p,'cancel','all');
 p.state.results=body=>body.trade===p.trades[0].ticket?receipt(p.trades,body):[];
 const message=await review.execute(yes);
 assert.match(message,/1 (?:of|out of) 3|1\/3/);
 assert.deepEqual(p.state.writes.map(w=>w.trade),p.trades.slice(0,2).map(t=>t.ticket));
 await review.execute(yes);
 assert.equal(p.state.writes.length,2);
});

test('a chart change or dismissal while a ticket is in flight blocks the remaining tickets',async()=>{
 for(const change of [p=>p.cell.token++,p=>p.state.expired=true,p=>p.state.dismissed=true]){
  const p=panel(),review=await card(p,'cancel','all');
  p.state.results=body=>{change(p);return receipt(p.trades,body);};
  await review.execute(()=>!p.state.dismissed);
  assert.deepEqual(p.state.writes.map(w=>w.trade),[p.trades[0].ticket],String(change));
 }
});
