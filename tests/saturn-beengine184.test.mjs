import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';

const a='K'.repeat(43),b='B'.repeat(43),id=ch=>ch.repeat(16);
const yes=()=>true,base={action:'bulk',mode:'breakeven',scope:'chart'};
const short={mode:'breakeven',side:'sell'};
const combined=(actions,scope='chart')=>({action:'bulk',mode:'combined',scope,actions});
function book(){
 const p=panel(),{state,trades}=p;
 state.px=96;
 state.accounts.push({key:b,tail:'5678',kind:'demo'});
 const position=trades[2];
 const add=(ch,market,side,price,stop)=>{
  trades.push({...position,market,side,ticket:id(ch),copies:[{...position.copies[0],price,stop,target:side==='sell'?80:120}]});
 };
 add('E','nq','buy',91,85);
 add('F','eth','sell',107,118);
 add('G','nq','buy',92,93);
 add('H','nq','sell',104,104);
 position.copies.push({...position.copies[0],key:b,price:102,lots:0.38});
 state.results=body=>body.expectedKeys.map(key=>{
  const copy=trades.find(t=>t.ticket===body.trade).copies.find(c=>c.key===key);
  return body.act==='breakeven'?{key,state:'moved',stop:copy.price}:
   {key,state:body.act==='cancel'?'cancelled':'closed'};
 }).reverse();
 return p;
}
const move=ch=>({action:'chart-manage',trade:id(ch),act:'breakeven',
 expectedKeys:ch==='C'?[b,a]:[a],expectedLots:ch==='C'?{[a]:0.15,[b]:0.38}:{[a]:0.15}});
async function card(p,q=base){
 const r=await p.run(q);
 assert.ok(r.review?.valid(),r.text);
 assert.deepEqual(p.state.writes,[]);
 return r.review;
}

for(const [query,ids] of [
 [base,'CE'],[{...base,side:'sell'},'C'],[{...base,side:'buy'},'E'],
 [{...base,scope:'all'},'CEF'],[{...base,scope:'all',side:'sell'},'CF']
]){
 test('breakeven binds only eligible copies and preserves exact lots for '+ids,async()=>{
  const p=book(),r=await card(p,query),detail=r.lines.join(' ');
  assert.match(detail,/break[ -]?even|to entry/i);
  assert.doesNotMatch(detail,/close at market|cancel pending/i);
  for(const t of p.trades)assert.equal(detail.includes(t.ticket),ids.includes(t.ticket[0]),t.ticket);
  if(ids.includes('C')){
   for(const entry of ['100','102'])assert.ok(detail.includes(entry));
   assert.ok(!detail.includes(a)&&!detail.includes(b));
  }
  const first=r.execute(yes);
  await r.execute(yes);
  const result=await first;
  assert.match(result,/confirmed|completed|moved/i);
  assert.doesNotMatch(result,/stopped|unverified|failed|nothing sent/i);
  assert.deepEqual(p.state.writes,[...ids].map(move));
  assert.equal(r.valid(),false);
 });
}

test('named scope preserves ordered stop moves, cancellations and opposite-side closes',async()=>{
 const p=book(),q=combined([
  {...short,market:'eth'},
  {mode:'cancel',market:'eth',side:'buy'},
  {...short,market:'nq'},
  {mode:'positions',market:'nq',side:'buy'}
 ],'named');
 const r=await card(p,q);
 await r.execute(yes);
 const manage=(ch,act)=>({action:'chart-manage',trade:id(ch),act,expectedKeys:[a]});
 assert.deepEqual(p.state.writes,[move('F'),manage('D','cancel'),move('C'),manage('E','close-open'),manage('G','close-open')]);
});

test('overlapping closes, duplicate stop actions and pending order types cannot claim positions',async()=>{
 for(const q of [
  combined([short,{mode:'positions'}]),combined([{mode:'positions',side:'sell'},short]),
  combined([short,{mode:'breakeven'}]),combined([{...short,market:'nq'},{mode:'positions',side:'sell',market:'nq'}],'named'),
  {...base,orderKind:'limit'},{...base,side:'both'}
 ]){
  const p=book(),r=await p.run(q);
  assert.ok(!r.review?.valid(),JSON.stringify(q));
  assert.deepEqual(p.state.writes,[]);
 }
});

test('no review when only protected or invalid entries remain',async()=>{
 for(const price of [0,-1,null,undefined,NaN,Infinity,'91']){
  const p=book();
  p.trades[4].copies[0].price=price;
  const r=await p.run({...base,side:'buy'});
  assert.ok(!r.review?.valid(),String(price));
  assert.deepEqual(p.state.writes,[]);
 }
});

test('changes to entry, size, stop or account after review prevent the entire group',async()=>{
 for(const change of [
  p=>p.trades[2].copies[1].price++,p=>p.trades[2].copies[0].lots++,
  p=>p.trades[4].copies[0].stop=91,p=>p.trades[2].copies[1].state='resting',
  p=>p.state.accounts[1].kind='live',p=>p.trades[7].copies[0].stop=112
 ]){
  const p=book(),r=await card(p);
  change(p);
  await r.execute(yes);
  assert.deepEqual(p.state.writes,[],String(change));
 }
});

test('wrong stop, wrong account, partial, duplicate and failed results stop further moves without retries',async()=>{
 for(const tamper of [
  rows=>rows[0].stop++,rows=>rows[0].stop=String(rows[0].stop),rows=>rows[1].key=rows[0].key,
  rows=>rows[0].state='closed',rows=>rows[0].why='private broker detail',rows=>rows.pop(),
  rows=>{[rows[0].stop,rows[1].stop]=[rows[1].stop,rows[0].stop];}
 ]){
  const p=book(),r=await card(p),respond=p.state.results;
  p.state.results=body=>{const rows=respond(body);tamper(rows);return rows;};
  const receipt=await r.execute(yes);
  assert.match(receipt,/stop|unverified|check open/i);
  assert.doesNotMatch(receipt,/private broker detail|completed/i);
  await r.execute(yes);
  assert.deepEqual(p.state.writes,[move('C')],String(tamper));
 }
});
