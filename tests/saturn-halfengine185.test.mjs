import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';

const a='K'.repeat(43),b='B'.repeat(43),id=x=>x.repeat(16),yes=()=>true;
const base={action:'bulk',mode:'half',scope:'chart'},short={mode:'half',side:'sell'};
const combined=(actions,scope='chart')=>({action:'bulk',mode:'combined',scope,actions});
function book(){
 const p=panel(),{state,trades}=p;
 state.accounts.push({key:b,tail:'5678',kind:'demo'});
 const existing=trades[2];
 for(const [name,market,side,lots] of [['E','nq','buy',0.42],['F','eth','sell',0.34],['G','nq','sell',0.08]]){
  trades.push({...existing,ticket:id(name),market,side,copies:[{...existing.copies[0],lots,
   stop:side==='buy'?90:110,target:side==='buy'?110:90}]});
 }
 existing.copies.push({...existing.copies[0],key:b,lots:0.27,price:101});
 state.results=body=>body.expectedKeys.map(key=>({key,state:{half:'part',cancel:'cancelled','close-open':'closed'}[body.act]})).reverse();
 return p;
}
const half=x=>({action:'chart-manage',trade:id(x),act:'half',expectedKeys:x==='C'?[b,a]:[a],
 expectedLots:x==='C'?{[b]:0.27,[a]:0.15}:{[a]:{E:0.42,F:0.34,G:0.08}[x]}});
async function review(p,query=base){
 const result=await p.run(query);
 assert.ok(result.review?.valid(),result.text);
 assert.deepEqual(p.state.writes,[]);
 return result.review;
}

for(const [query,ids] of [
 [base,'CEG'],[{...base,side:'sell'},'CG'],[{...base,side:'buy'},'E'],
 [{...base,scope:'all'},'CEFG'],[{...base,scope:'all',side:'sell'},'CFG']
]){
 test('each half close binds every reviewed account and original size once for '+ids,async()=>{
  const p=book(),card=await review(p,query),text=card.lines.join(' ');
  assert.match(text,/half|50%/i);
  assert.ok(!text.includes(a)&&!text.includes(b));
  for(const t of p.trades){
   assert.equal(text.includes(t.ticket),ids.includes(t.ticket[0]),t.ticket);
   if(ids.includes(t.ticket[0]))for(const c of t.copies)assert.ok(text.includes(String(c.lots)),String(c.lots));
  }
  p.trades[2].copies.reverse();
  const first=card.execute(yes);
  await card.execute(yes);
  const msg=await first;
  assert.match(msg,/completed|confirmed|reduced/i);
  assert.doesNotMatch(msg,/stopped|unverified|nothing sent/i);
  assert.deepEqual(p.state.writes,[...ids].map(half));
  assert.equal(card.valid(),false);
 });
}

test('named half closes retain step order and never change pending or full-close payloads',async()=>{
 const p=book(),query=combined([
  {...short,market:'eth'},{mode:'cancel',side:'buy',market:'eth'},
  {...short,market:'nq'},{mode:'positions',side:'buy',market:'nq'}
 ],'named');
 const card=await review(p,query);
 query.actions[2].side='buy';
 await card.execute(yes);
 assert.deepEqual(p.state.writes,[half('F'),
  {action:'chart-manage',trade:id('D'),act:'cancel',expectedKeys:[a]},half('C'),half('G'),
  {action:'chart-manage',trade:id('E'),act:'close-open',expectedKeys:[a]}]);
});

test('order filters and overlapping position actions cannot broaden half closes',async()=>{
 for(const q of [
  {...base,orderKind:'stop'},{...base,side:'both'},
  combined([short,{mode:'half'}]),combined([short,{mode:'breakeven'}]),
  combined([{mode:'positions',side:'sell'},short]),
  combined([{...short,market:'eth'},{mode:'positions',market:'eth'}],'named')
 ]){
  const p=book(),result=await p.run(q);
  assert.ok(!result.review?.valid(),JSON.stringify(q));
  assert.deepEqual(p.state.writes,[]);
 }
});

test('a changed copy anywhere in the group stops all half closes before the first write',async()=>{
 for(const change of [
  p=>p.trades[6].copies[0].lots=0.04,p=>p.trades[2].copies.pop(),p=>p.trades[2].copies[1].price++,
  p=>p.trades[4].copies[0].state='resting',p=>p.state.accounts[1].kind='live',
  p=>p.trades[2].copies[1].key=a,p=>p.cell.token++,p=>p.state.expired=true
 ]){
  const p=book(),card=await review(p);
  change(p);
  await card.execute(yes);
  assert.deepEqual(p.state.writes,[],String(change));
 }
});

test('only a complete set of part receipts allows the next half close',async()=>{
 for(const corrupt of [
  rows=>rows[0].state='closed',rows=>rows[1].state='moved',rows=>rows[0].state='same',
  rows=>rows.pop(),rows=>rows[0].key=rows[1].key,rows=>rows[1].key='Z'.repeat(43),
  rows=>rows[0].why='private broker detail'
 ]){
  const p=book(),card=await review(p),respond=p.state.results;
  p.state.results=body=>{const rows=respond(body);corrupt(rows);return rows;};
  const msg=await card.execute(yes);
  assert.match(msg,/stopped|unverified|check open/i);
  assert.doesNotMatch(msg,/private broker detail|completed/i);
  await card.execute(yes);
  assert.deepEqual(p.state.writes,[half('C')],String(corrupt));
 }
});

test('later size reservation refusal preserves partial progress and never retries',async()=>{
 const p=book(),card=await review(p),respond=p.state.results;
 p.state.results=body=>body.trade===id('E')?[{key:a,why:'This size was already reviewed. Check Open before trying again.'}]:respond(body);
 const msg=await card.execute(yes);
 assert.match(msg,/1 of 3/);
 await card.execute(yes);
 assert.deepEqual(p.state.writes,[half('C'),half('E')]);
});
