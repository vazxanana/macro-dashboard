import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';

const key='K'.repeat(43),other='B'.repeat(43),ticket=c=>c.repeat(16);
const buy=market=>({mode:'cancel',side:'buy',orderKind:'limit',market});
const short=market=>({mode:'positions',side:'sell',market});
const request=(actions=[buy('eth'),short('nq')])=>({action:'bulk',mode:'combined',scope:'named',actions});
const yes=()=>true;
function book(){
 const p=panel(),{trades,state}=p;
 // A, B and D are pending buys, C and E are open shorts, F is a long.
 trades[1].kind='stop';
 trades[1].copies[0].price=105;
 trades.push({...structuredClone(trades[2]),ticket:ticket('E'),market:'eth'});
 const long={...structuredClone(trades[2]),ticket:ticket('F'),side:'buy'};
 Object.assign(long.copies[0],{stop:90,target:110});
 trades.push(long);
 state.accounts.push({key:other,tail:'5678',kind:'demo'});
 trades[3].copies.push({...trades[3].copies[0],key:other});
 return p;
}
const writes=ids=>[...ids].map(c=>({action:'chart-manage',trade:ticket(c),
 act:'CEF'.includes(c)?'close-open':'cancel',expectedKeys:c==='D'?[other,key]:[key]}));
async function card(p,q=request()){
 const result=await p.run(q);
 assert.ok(result.review?.valid(),result.text);
 assert.deepEqual(p.state.writes,[]);
 return result.review;
}

for(const [actions,ids] of [
 [[buy('eth'),short('nq')],'DC'],
 [[short('eth'),short('nq')],'EC'],
 [[buy('nq'),buy('eth')],'AD'],
 [[short('eth'),buy('nq'),short('nq')],'EAC'],
 [[buy('eth'),short('nq'),buy('nq'),short('eth')],'DCAE']
]){
 test('named market review and confirmation preserve ticket order '+ids,async()=>{
  const p=book(),r=await card(p,request(actions));
  const steps=r.lines.filter(line=>/^Step \d+/.test(line));
  assert.equal(steps.length,actions.length);
  assert.doesNotMatch(r.lines[0],/all markets|this chart/i);
  for(const [i,f] of actions.entries()){
   const market=new RegExp('\\b'+f.market+'\\b','i');
   assert.match(r.lines[0],market);
   assert.match(steps[i],new RegExp('^Step '+(i+1)+'\\b'));
   assert.match(steps[i],market);
   assert.doesNotMatch(steps[i],f.market==='nq'?/\beth\b/i:/\bnq\b/i);
   assert.match(steps[i],f.mode==='cancel'?/cancel buy limit orders/i:/close short positions/i);
   const start=r.lines.indexOf(steps[i]),end=steps[i+1]?r.lines.indexOf(steps[i+1]):r.lines.length;
   const section=r.lines.slice(start,end).join(' ');
   for(const t of p.trades)assert.equal(section.includes(t.ticket),t.ticket===ticket(ids[i]));
  }
  const first=r.execute(yes);
  await r.execute(yes);
  assert.match(await first,/confirmed/i);
  assert.deepEqual(p.state.writes,writes(ids));
  assert.equal(p.state.key,'nq');
 });
}

test('a missing market match does not substitute a ticket on the active chart',async()=>{
 for(const index of [2,3]){
  const p=book();
  p.trades.splice(index,1);
  const result=await p.run(request());
  assert.equal(result.ok,false);
  assert.ok(!result.review);
  assert.deepEqual(p.state.writes,[]);
 }
});
test('malformed market clauses and conflicting scopes do not create an actionable review',async()=>{
 const invalid=[
  {scope:'chart'},{scope:'all'},{scope:'named',mode:'cancel'},{market:'eth'},
  {actions:[buy('eth'),{mode:'positions',side:'sell'}]},
  {actions:[buy('eth'),{...short('nq'),scope:'all'}]},
  {actions:[buy('eth'),short('nq'),{market:'eth',mode:'cancel'}]},
  ...[undefined,null,'','all','constructor','__proto__','unknown',['eth'],1].map(k=>({actions:[buy(k),short('nq')]}))
 ];
 for(const override of invalid){
  const p=book(),result=await p.run({...request(),...override});
  assert.equal(result.ok,false,JSON.stringify(override));
  assert.ok(!result.review);
  assert.deepEqual(p.state.writes,[]);
 }
});
test('a duplicate ticket spanning two named markets is refused even with disjoint filters',async()=>{
 const p=book();
 p.trades[3].ticket=p.trades[2].ticket;
 const result=await p.run(request());
 assert.equal(result.ok,false);
 assert.ok(!result.review);
 assert.deepEqual(p.state.writes,[]);
});
test('changes to either market before confirmation invalidate the whole selection',async()=>{
 for(const change of [
  p=>p.trades[3].market='nq',p=>p.trades[2].market='eth',
  p=>p.trades[4].market='nq',p=>p.trades[0].market='eth',
  p=>p.trades[2].copies[0].lots++,p=>p.trades[3].copies.pop(),
  p=>p.trades[3].ticket=p.trades[2].ticket,p=>p.state.accounts[1].kind='live',
  p=>p.state.key='eth'
 ]){
  const p=book(),r=await card(p);
  change(p);
  await r.execute(yes);
  assert.deepEqual(p.state.writes,[],String(change));
 }
});
test('changing original clause markets after review cannot redirect a confirmed order',async()=>{
 const p=book(),q=request(),r=await card(p,q);
 q.actions[0].market='nq';q.actions[1].market='eth';
 p.trades[0].copies[0].lots++;
 p.trades[4].copies[0].lots++;
 await r.execute(yes);
 assert.deepEqual(p.state.writes,writes('DC'));
});
test('a missing cross-market receipt stops before later markets and cannot be retried',async()=>{
 const p=book(),r=await card(p,request([short('nq'),buy('eth'),buy('nq')]));
 p.state.results=body=>[{key,state:body.act==='cancel'?'cancelled':'closed'}];
 assert.match(await r.execute(yes),/1 of 3/);
 await r.execute(yes);
 assert.deepEqual(p.state.writes,writes('CD'));
});
