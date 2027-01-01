import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(){
 const now=new Date(2026,11,17,12).getTime(),d=Date.UTC(2026,11,17)/86400000; // Thursday
 const goal={id:2,kind:'goal',text:'journal three days a week',at:d-30,
  kept:[d-1,d-1,d-2,d+1,d-7,d-8,d-9],days:[d-3,d-2],muted:true};
 const data={items:[{id:1,kind:'mistake',text:'chasing',at:d-30},goal],quiet:true};
 const coach=C.create({u:'alice',now:()=>now,store:()=>({
  getItem(key){assert.equal(key,'aureum.saturn.coach.v1:alice');return JSON.stringify(data);},
  setItem(){assert.fail('read only');}
 })});
 const ask=q=>{coach.heard(q);return coach.turn(q)?.text;};
 return {d,data,goal,ask,coach};
}
test('weekly progress excludes duplicates, conflicts and future reports and distinguishes today',()=>{
 const {ask}=fixture();
 const reply=ask('Am I on track for goal 2?');
 assert.match(reply,/Monday 14 Dec to Sunday 20 Dec/);
 assert.match(reply,/1 of 3 target days confirmed/);
 assert.match(reply,/2 more confirmed days.*3 calendar days remain/);
 const dates=ask('show weekly evidence');
 assert.match(dates,/Unreported — 17 Dec/);
 assert.match(dates,/Conflicting — 15 Dec/);
 assert.match(ask('what about last week?'),/reached your weekly target/);
 assert.match(ask('and this week?'),/1 of 3/);
});
test('saved date bounds the review and earlier history cannot count',()=>{
 const {d,goal,ask}=fixture();
 goal.at=d;
 assert.match(ask('review goal 2 this week'),/Tracking began 17 Dec.*\n0 of 3/);
 assert.match(ask('and last week?'),/had not started/);
});
test('unspecified units and ambiguous ranges are not inferred from day reports',()=>{
 const {goal,ask}=fixture();
 for(const text of ['journal three times a week','review 3 trades each week','practice two or three days weekly','take at most 3 days a week','practice 8 days each week']){
  goal.text=text;
  assert.match(ask('check weekly target for goal 2'),/one clear weekly day target/);
 }
 goal.text='review notes at least 4 days each week';
 assert.match(ask('check weekly target for goal 2'),/1 of 4/);
});
test('follow-up dates cannot transfer to another goal or a paused session',()=>{
 const {ask,goal,data,coach}=fixture();
 ask('review goal 2 this week');
 goal.text='review notes 4 days a week';
 assert.doesNotMatch(ask('show weekly evidence')||'',/Held —/);
 ask('check weekly target for goal 2');
 data.paused=true;
 assert.match(ask('which days did you count?'),/paused/);
 data.paused=false;
 ask('check weekly target for goal 2');
 coach.release();
 assert.doesNotMatch(ask('show weekly evidence')||'',/Held —/);
});
