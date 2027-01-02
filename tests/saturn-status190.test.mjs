import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';
const yes=()=>true;
async function lost(){
 const p=panel();
 p.state.lost=true;
 const {review}=await p.review();
 assert.equal(review.canCheck(),false);
 await review.execute(yes);
 assert.equal(review.canCheck(),true);
 return {...p,review};
}
test('uncertain cancellation can check the exact pending copy without cancelling again',async()=>{
 const p=await lost(),r=p.review;
 assert.match(await r.check(yes),/Pending.*0.15 lots/);
 const [t]=p.state.data.trades.splice(0,1);
 assert.match(await r.check(yes),/Not listed.*unverified/);
 p.state.data.done.push({key:t.copies[0].key,ticket:t.ticket,market:t.market,side:t.side});
 assert.match(await r.check(yes),/Recorded closed/);
 assert.equal(p.state.writes.length,1);
 assert.equal(r.valid(),false);
});
test('incomplete data, duplicate tickets, account mismatch and changed scope never claim a result',async()=>{
 for(const change of [p=>p.state.data.incomplete=true,p=>p.trades.push(p.trades[0]),
   p=>p.trades[0].market='eth',p=>p.trades[0].side='sell',p=>p.trades[0].copies[0].lots=0,
   p=>p.state.accounts[0].kind='live',p=>p.trades[0].copies[0].key='Z'.repeat(43),
   p=>p.state.expired=true,p=>p.cell.token++]){
  const p=await lost();change(p);
  assert.match(await p.review.check(yes),/unverified/,String(change));
  assert.equal(p.state.writes.length,1);
 }
});
test('superseded pending status reads cannot show old ticket details',async()=>{
 const p=await lost();
 let release;
 p.state.pending=new Promise(r=>release=r);
 const request=p.review.check(yes);
 p.state.expired=true;
 release();
 assert.match(await request,/unverified/);
 assert.equal(p.state.writes.length,1);
});
