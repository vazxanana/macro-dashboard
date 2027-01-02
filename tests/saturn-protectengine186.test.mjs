import test from 'node:test';
import assert from 'node:assert/strict';
import {panel} from './helpers/saturn-review-panel.mjs';

const a='K'.repeat(43),b='B'.repeat(43),id=x=>x.repeat(16),yes=()=>true;
const base={action:'bulk',mode:'halfProtect',scope:'chart'},short={...base,side:'sell'};
const sizes={C:{[a]:0.15,[b]:0.35},E:{[a]:0.2},F:{[a]:0.4},G:{[a]:0.12}};
const left={C:{[a]:0.08,[b]:0.18},E:{[a]:0.1},F:{[a]:0.2},G:{[a]:0.06}};
const payload=(x,act)=>({action:'chart-manage',act,trade:id(x),expectedKeys:Object.keys(sizes[x]).sort(),
 expectedLots:(act==='half'?sizes:left)[x]});
const half=x=>payload(x,'half'),move=x=>payload(x,'breakeven');

function book(){
 const p=panel(),{trades,state}=p;
 state.px=96;
 state.data.checkedHalfRemainders=true;
 state.accounts.push({key:b,tail:'5678',kind:'demo'});
 const existing=trades[2];
 for(const [name,market,side] of [['E','nq','sell'],['F','eth','sell'],['G','nq','buy']]){
  const buy=side==='buy';
  trades.push({...existing,ticket:id(name),market,side,copies:[{...existing.copies[0],
   lots:sizes[name][a],price:buy?93:103,stop:buy?90:110,target:buy?110:90}]});
 }
 existing.copies.push({...existing.copies[0],key:b,lots:sizes.C[b],price:101});
 state.results=body=>{
  const ticket=trades.find(t=>t.ticket===body.trade);
  const rows=ticket.copies.map(c=>{
   if(body.act==='half'){
    c.lots=left[ticket.ticket[0]][c.key];
    return {key:c.key,state:'part',remainingLots:c.lots};
   }
   c.stop=c.price;
   return {key:c.key,state:'moved',stop:c.stop};
  });
  p.after?.(body,rows);
  return rows.reverse();
 };
 return p;
}
async function review(p,q=short){
 const r=await p.run(q);
 assert.ok(r.review?.valid(),r.text);
 assert.deepEqual(p.state.writes,[]);
 return r.review;
}
for(const [q,ids] of [[short,'CE'],[{...base,side:'buy'},'G'],[base,'CEG'],[{...short,scope:'all'},'CEF']]){
 test('all reductions precede fresh size and account checks and stops at each entry for '+ids,async()=>{
  const p=book(),card=await review(p,q),details=card.lines.join(' ');
  assert.match(details,/half|50%/i);
  assert.match(details,/entry|breakeven/i);
  for(const t of p.trades)assert.equal(details.includes(t.ticket),ids.includes(t.ticket[0]),t.ticket);
  const selected=[...ids];
  const first=card.execute(yes);
  await card.execute(yes);
  const message=await first;
  assert.doesNotMatch(message,/stopped|unverified|nothing sent/i);
  assert.deepEqual(p.state.writes,[...selected.map(half),...selected.map(move)]);
  const calls=p.calls.flatMap((v,i)=>v==='chart-manage'?[i]:[]);
  const between=p.calls.slice(calls[ids.length-1]+1,calls[ids.length]);
  for(const action of ['chart-book','chart-accounts'])assert.ok(between.includes(action),action);
  assert.equal(card.valid(),false);
 });
}
test('rejects protected copies before any reduction, including mixed copies and better stops',async()=>{
 for(const [index,stop] of [[2,100],[2,99],[6,93],[6,94]]){
  const p=book();
  p.trades[index].copies[0].stop=stop;
  const r=await p.run(base);
  assert.ok(!r.review?.valid(),String(stop));
  assert.deepEqual(p.state.writes,[]);
 }
});
test('a changed review blocks both actions',async()=>{
 for(const change of [p=>p.cell.token++,p=>p.state.expired=true,p=>p.state.accounts[0].kind='live',
   p=>delete p.state.data.checkedHalfRemainders,
   p=>p.trades[4].copies[0].target++,p=>p.trades[2].copies[1].lots=0.27]){
  const p=book(),card=await review(p);
  change(p);
  await card.execute(yes);
  assert.deepEqual(p.state.writes,[],String(change));
 }
});
test('incomplete or impossible partial receipts stop the sequence and cannot replay',async()=>{
 for(const change of [r=>r.pop(),r=>r[0].key=r[1].key,r=>r[0].state='closed',r=>r[0].why='private broker error',
  r=>delete r[1].remainingLots,r=>r[0].remainingLots=0,r=>r[0].remainingLots=0.15,
  r=>r[0].remainingLots=0.2,r=>r[0].remainingLots='0.08',r=>r[0].remainingLots=NaN]){
  const p=book(),card=await review(p);
  p.after=(body,rows)=>change(rows);
  const msg=await card.execute(yes);
  assert.doesNotMatch(msg,/private broker error|completed/i);
  await card.execute(yes);
  assert.deepEqual(p.state.writes,[half('C')],String(change));
 }
});
test('fresh book and account mismatches after the reductions block every stop move',async()=>{
 for(const change of [
  p=>p.trades[2].copies[0].lots=0.09,p=>p.trades[2].copies.reverse().pop(),
  p=>p.trades[2].copies[1].price++,p=>p.trades[2].copies[1].target++,p=>p.trades[2].copies[1].stop++,
  p=>p.trades[4].copies[0].state='resting',p=>p.trades[4].at++,p=>p.state.data.incomplete=true,
  p=>p.state.accounts[1].kind='live',p=>p.state.accounts[0].tail='7654',p=>p.state.accounts.pop(),
  p=>p.state.expired=true,p=>p.cell.token++,p=>p.state.dismissed=true
 ]){
  const p=book(),card=await review(p);
  p.after=body=>{if(body.trade===id('E')&&body.act==='half')change(p);};
  await card.execute(()=>!p.state.dismissed);
  await card.execute(yes);
  assert.deepEqual(p.state.writes,[half('C'),half('E')],String(change));
 }
});
test('wrong or missing stop receipts prevent later moves and never trigger another reduction',async()=>{
 for(const change of [r=>r[0].stop++,r=>r[0].state='part',r=>r.pop(),r=>r[0].key=r[1].key,r=>r[0].why='not moved']){
  const p=book(),card=await review(p);
  p.after=(body,rows)=>{if(body.act==='breakeven')change(rows);};
  const msg=await card.execute(yes);
  assert.doesNotMatch(msg,/completed/i);
  await card.execute(yes);
  assert.deepEqual(p.state.writes,[half('C'),half('E'),move('C')],String(change));
 }
});

test('paired reviews require explicit broker support for verified remaining lots',async()=>{
 for(const flag of [false,undefined,'true',1]){
  const p=book();
  if(flag===undefined)delete p.state.data.checkedHalfRemainders;
  else p.state.data.checkedHalfRemainders=flag;
  const r=await p.run(short);
  assert.ok(!r.review?.valid());
  assert.deepEqual(p.state.writes,[]);
 }
});

test('failure on the second reduction leaves the first reduced with no stop writes or replay',async()=>{
 const p=book(),card=await review(p);
 p.after=(body,rows)=>{if(body.trade===id('E'))rows[0].why='reviewed size already claimed';};
 const msg=await card.execute(yes);
 assert.doesNotMatch(msg,/completed/i);
 await card.execute(yes);
 assert.deepEqual(p.state.writes,[half('C'),half('E')]);
});
test('dismissal during the second book read prevents the entire protection phase',async()=>{
 const p=book(),card=await review(p);
 let release;
 p.after=body=>{
  if(body.trade===id('E')&&body.act==='half')p.state.pending=new Promise(resolve=>{release=resolve;});
 };
 const first=card.execute(()=>!p.state.dismissed);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(typeof release,'function');
 p.state.dismissed=true;
 release();
 await first;
 assert.deepEqual(p.state.writes,[half('C'),half('E')]);
});
