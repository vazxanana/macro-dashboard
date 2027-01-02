import test from 'node:test';
import assert from 'node:assert/strict';
import {panel} from './helpers/saturn-review-panel.mjs';

const key='K'.repeat(43),id=x=>x.repeat(16),yes=()=>true;
const scope={action:'bulk',mode:'halfProtect',scope:'chart',side:'sell'};
const expected=(x,act,lots)=>({action:'chart-manage',trade:id(x),act,expectedKeys:[key],expectedLots:{[key]:lots}});
const halves=[expected('C','half',0.15),expected('E','half',0.35)];
const moves=[expected('C','breakeven',0.08),expected('E','breakeven',0.18)];
const original=[...halves,...moves];

async function attempt(fail='breakeven',ticket='E'){
 const p=panel(),{state,trades}=p;
 state.data.checkedHalfRemainders=true;
 state.px=96;
 const first=trades[2],second=structuredClone(first);
 second.ticket=id('E');
 Object.assign(second.copies[0],{lots:0.35,price:103,stop:112});
 trades.push(second);
 state.results=body=>{
  const copy=trades.find(t=>t.ticket===body.trade).copies[0];
  if(body.act===fail&&body.trade===id(ticket)){
   fail=null;
   return [{key,why:'refused'}];
  }
  if(body.act==='half'){
   copy.lots=body.trade===id('C')?0.08:0.18;
   return [{key,state:'part',remainingLots:copy.lots}];
  }
  copy.stop=copy.price;
  return [{key,state:'moved',stop:copy.stop}];
 };
 const {review}=await p.run(scope);
 assert.ok(review.valid());
 await review.execute(yes);
 assert.equal(review.valid(),false);
 return {...p,first,second,copy:second.copies[0],review};
}

async function retry(p){
 assert.equal(p.review.canRecover(),true);
 const {calls}=p,start=calls.length;
 const result=await p.review.recover(yes);
 assert.ok(result?.review?.valid(),result?.text);
 for(const action of ['chart-book','chart-accounts'])assert.ok(calls.slice(start).includes(action),action);
 assert.deepEqual(p.state.writes,original);
 return result.review;
}

test('a stop-only review excludes successes and unrelated new tickets and uses the reduced lots once',async()=>{
 const p=await attempt();
 const extra=structuredClone(p.second);
 extra.ticket=id('F');
 p.trades.push(extra);
 const card=await retry(p),text=card.lines.join(' ');
 assert.ok(text.includes(p.second.ticket));
 for(const t of [p.first,extra])assert.ok(!text.includes(t.ticket));
 assert.match(text,/0\.18/);
 assert.match(text,/103/);
 assert.match(card.button,/stop|entry|breakeven/i);
 const first=card.execute(yes);
 await card.execute(yes);
 await first;
 await p.review.execute(yes);
 assert.deepEqual(p.state.writes,[...original,moves[1]]);
 assert.equal(p.copy.stop,103);
 assert.equal(extra.copies[0].stop,112);
 assert.equal(card.valid(),false);
 assert.equal(p.review.canRecover(),false);
});

test('a first stop failure can recover both original tickets without repeating any half close',async()=>{
 const p=await attempt('breakeven','C');
 assert.deepEqual(p.state.writes,[...halves,moves[0]]);
 assert.equal(p.review.canRecover(),true);
 const result=await p.review.recover(yes);
 assert.ok(result?.review?.valid(),result?.text);
 await result.review.execute(yes);
 assert.deepEqual(p.state.writes,[...halves,moves[0],...moves]);
});

test('no recovery after a successful sequence or an unverified reduction',async()=>{
 for(const fail of [null,'half']){
  const p=await attempt(fail);
  assert.equal(p.review.canRecover(),false);
  assert.ok(!(await p.review.recover(yes))?.review?.valid());
  assert.deepEqual(p.state.writes,fail?halves:original);
 }
});

const changes=[
 p=>p.copy.lots=0.19,p=>p.copy.stop++,p=>p.copy.price++,p=>p.copy.target++,p=>p.copy.state='resting',
 p=>p.copy.stop=p.copy.price,p=>p.copy.stop=p.copy.price-1,p=>p.second.at++,p=>p.second.market='eth',
 p=>p.second.copies.push({...p.copy}),p=>p.trades.pop(),p=>p.state.data.incomplete=true,
 p=>p.state.accounts[0].kind='live',p=>p.state.accounts[0].tail='4321',p=>p.state.accounts.pop(),
 p=>p.cell.token++,p=>p.state.expired=true
];
test('a changed or already protected ticket is never offered for a repeat stop move',async()=>{
 for(const change of changes){
  const p=await attempt();
  change(p);
  const result=await p.review.recover(yes);
  assert.ok(!result?.review?.valid(),String(change));
  assert.deepEqual(p.state.writes,original,String(change));
 }
});
test('stop-only confirmation rechecks the original ticket and demo account after the new review',async()=>{
 for(const change of changes){
  const p=await attempt(),card=await retry(p);
  change(p);
  await card.execute(yes);
  assert.deepEqual(p.state.writes,original,String(change));
 }
});
test('closing chat during the recovery read prevents a fresh confirmation',async()=>{
 const p=await attempt();
 let release,connected=true;
 p.state.pending=new Promise(resolve=>{release=resolve;});
 const result=p.review.recover(()=>connected);
 await new Promise(resolve=>setImmediate(resolve));
 connected=false;
 release();
 assert.ok(!(await result)?.review?.valid());
 assert.deepEqual(p.state.writes,original);
});

test('a lost stop acknowledgement cannot trigger a second move on an already protected ticket',async()=>{
 const p=await attempt('breakeven','C');
 p.first.copies[0].stop=p.first.copies[0].price;
 const [one,two]=await Promise.all([p.review.recover(yes),p.review.recover(yes)]);
 assert.ok(one.review?.valid(),one.text);
 assert.ok(!two.review);
 assert.ok(!one.review.lines.join(' ').includes(p.first.ticket));
 assert.ok(one.review.lines.join(' ').includes(p.second.ticket));
 await one.review.execute(yes);
 assert.deepEqual(p.state.writes,original);
});
