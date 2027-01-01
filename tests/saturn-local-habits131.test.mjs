import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,17)/86400000;
 let now=new Date(2026,11,17,12).getTime();
 const row=(id,text,days,kept)=>({kind:'mistake',at:d-13,id,text,days:days.map(n=>d-n),kept:kept.map(n=>d-n)});
 const data={items:[row(1,'chasing entries',[0,0,1,4,5,7,8,-1],[2,3,4]),row(2,'overtrading',[0,2,4,7,8],[1,3])]};
 const c=coach.create({u:'habits',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem(){assert.fail('comparison is read only');}})});
 return {data,d,release:()=>c.release(),tick:n=>now+=n,ask:q=>{c.heard(q);return c.turn(q)?.text||'';}};
}
test('overlap details require an explicit outcome for both mistakes',()=>{
 const {ask}=fixture();
 assert.match(ask('which mistakes happen together?'),/Pair 1 .*3 shared days/);
 const text=ask('explain pair 1');
 assert.match(text,/Both happened on 3 of 6 paired days/);
 assert.match(text,/Only the first — 16 Dec/);
 assert.match(text,/Only the second — 15 Dec/);
 assert.match(text,/Both avoided — 14 Dec/);
 assert.match(ask('which days were excluded?'),/Conflicting reports — 13 Dec.*\nOne or both reports missing — 12 Dec/);
});
test('weekly overlap compares shares, omitting dates before tracking began',()=>{
 const {data,d,ask}=fixture();
 ask('compare mistake 1 with mistake 2');
 assert.match(ask('are they happening together less often?'),/1 of 4 paired days.*2 of 2 paired days.*\nBoth happened on a smaller share/);
 data.items[1].at=d-3;
 assert.match(ask('compare mistakes 1 and 2'),/1 of 4 paired days/);
 assert.match(ask('is their overlap improving?'),/Too few paired reports/);
 assert.match(ask('which mistakes happen together?'),/at least two shared days/);
});
test('multiple matches require a choice and keep the selected pair for followups',()=>{
 const {ask,data}=fixture();
 data.items.push({...data.items[1],id:3,text:'revenge trading'});
 ask('which mistakes happen together?');
 assert.match(ask('show overlap dates'),/Choose one/);
 const detail=ask('explain pair 3');
 assert.match(detail,/revenge trading/);
 assert.match(ask('compare their overlap by week'),/revenge trading/);
});
test('stale report selections cannot persist through edits, expiry or release',()=>{
 const {ask,data,tick,release}=fixture();
 const start=()=>ask('compare mistakes 1 and 2');
 start();data.items[1].days.pop();
 assert.match(ask('show overlap dates'),/reports changed/);
 start();tick(86400000);
 assert.doesNotMatch(ask('show overlap dates'),/overtrading/);
 start();release();
 assert.doesNotMatch(ask('show overlap dates'),/overtrading/);
 data.paused=true;
 assert.match(start(),/paused/);
});
