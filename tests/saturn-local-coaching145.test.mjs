import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const base=Date.UTC(2026,11,1)/86400000-1;
 let clock=new Date(2026,11,20,12).getTime();
 const item={kind:'mistake',id:8,at:base+1,text:'chasing Gold',works:'check the list',
  days:[1,6,8,10,12,15,17,17].map(x=>base+x),
  kept:[2,3,4,5,7,8,11,12,14,16,18,19,20,21].map(x=>base+x)};
 const record={items:[item]};
 const coach=Coach.create({u:'recovery',now:()=>clock,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('no reports added in a review')
 })});
 const ask=q=>{coach.heard(q);return (coach.practiceFollowup(q)||coach.turn(q))?.text||'';};
 ask('show recovery for mistake 1');
 return {ask,item,record,coach,tick:ms=>clock+=ms};
}
test('a recovery day is not counted in the follow-up window',()=>{
 const {ask,coach}=fixture();
 assert.equal(coach.ownsPractice('what about one day?'),false);
 assert.equal(coach.ownsPractice('did I slip again within three days?'),true);
 assert.match(ask('did I slip again within three days?'),/Following 3 days.*every day — 1.*another slip — 2.*conflicting — 1.*progress — 1/s);
 assert.match(ask('show repeat slip dates'),/18 Dec → still in progress.*11 Dec → unclear.*13 Dec.*12 Dec.*7 Dec → another slip reported on 10 Dec.*9 Dec.*8 Dec.*2 Dec → avoided every day through 5 Dec/s);
 assert.match(ask('what about one day?'),/Following 1 day.*every day — 2.*another slip — 1.*conflicting — 2.*progress — 0/s);
 assert.match(ask('what about a week?'),/Following 7 days/);
});
test('a later report is not an uninterrupted run across a missing date',()=>{
 const {ask}=fixture();
 assert.match(ask('did my recoveries last for seven days?'),/every day — 0.*another slip — 4.*progress — 1/s);
 assert.match(ask('which recovery lasted longest?'),/3 days.*2 Dec → 3 Dec to 5 Dec.*reported slip on 6 Dec/s);
 assert.match(ask('show repeat slip dates'),/Following 7 days/);
});
test('rehearsal contrasts a documented run with a repeat using the saved cue',()=>{
 const {ask}=fixture();
 assert.match(ask('how can I avoid slipping again?'),/16 Dec.*17 Dec.*2 Dec through 5 Dec.*confirmation.*check the list/s);
});
test('changed or unavailable memory cannot silently supply a new rehearsal',()=>{
 const p=fixture();
 p.item.kept.pop();
 assert.match(p.ask('did my recoveries hold?'),/reports changed/);
 const q=fixture();
 q.record.paused=true;
 assert.match(q.ask('did I slip again?'),/paused/);
 const r=fixture();
 r.tick(600000);
 assert.equal(r.coach.ownsPractice('did I slip again?'),false);
 const t=fixture();
 t.coach.release();
 assert.equal(t.coach.ownsPractice('did I slip again?'),false);
});
