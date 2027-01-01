import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(){
 const date=n=>Date.UTC(2026,11,n)/86400000;
 let clock=new Date(2026,11,30,12).getTime(),writes=0;
 const goal={kind:'goal',id:3,text:'journal three days a week',works:'open the checklist',at:date(-10),
  kept:[0,1,3,3,14,15,16,21,22,23,24,30].map(date),
  days:[7,8,9,10,11,16,17,18,19,30].map(date)};
 const data={items:[goal]};
 const api=coach.create({u:'test',now:()=>clock,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>{writes++;}})});
 const ask=q=>{
  assert.ok(api.ownsPractice(q),q);
  api.heard(q);
  const reply=api.practiceFollowup(q);
  assert.equal(reply?.private,true,q);
  return reply.text;
 };
 return {date,goal,data,api,ask,tick:ms=>clock+=ms,writes:()=>writes};
}
const open='how often did I meet goal one?';
test('apply the saved target across identical complete weeks and compare trial targets without logging',()=>{
 const f=fixture(),{ask}=f;
 assert.match(ask(open),/4 of the last 4.*2 met, 1 missed, 1 uncertain.*30 Nov .*6 Dec .*3 confirmed/s);
 assert.match(ask('what if I aimed for one more day?'),/Trial target 4 days.*1 met, 1 missed, 2 uncertain/s);
 assert.match(ask('which weeks would change?'),/30 Nov .*6 Dec .*met → uncertain/);
 assert.match(ask('first changed week'),/3, at most 7/);
 assert.match(ask('compare all weekly targets'),/1 day .*3 days .*saved.*7 days/s);
 assert.match(ask('try eight days'),/unchanged/);
 assert.match(ask('show the saved target'),/Saved target 3 days/);
 assert.equal(f.writes(),0);
});
test('navigate between outcomes, separate conflicting from missing, show saved tactic without inferring use',()=>{
 const {ask}=fixture();
 ask('show my weekly history for goal 1');
 assert.match(ask('which reports would matter?'),/1 more confirmed day needed.*Missing .*20 Dec.*Conflicting .*16 Dec/s);
 assert.match(ask('first missed week'),/7 Dec .*13 Dec.*at most 2.*open the checklist/s);
 assert.match(ask('next missed week'),/selection is unchanged/);
 assert.match(ask('show current week in this review'),/7 Dec .*13 Dec/);
 assert.match(ask('next uncertain week'),/14 Dec .*20 Dec/);
 assert.match(ask('when did I reach it?'),/Thursday 3 Dec.*Earlier reports are incomplete.*Wednesday 23 Dec/s);
});
test('ignore partial weeks, incomplete current week, and ambiguous goals',()=>{
 const f=fixture();
 f.goal.at=f.date(2);
 assert.match(f.ask(open),/3 of the last 4.*1 met, 1 missed, 1 uncertain/s);
 f.goal.at=f.date(22);
 assert.match(f.ask(open),/No full Monday/);
 f.goal.text='journal up to three days per week';
 assert.match(f.ask(open),/one weekly day target/);
});
test('reject stale, paused or changed records and clear private followups on release',()=>{
 for(const change of [f=>f.tick(120000),f=>f.tick(-100),f=>f.goal.kept.push(f.date(20)),f=>f.goal.works='check my calendar']){
  const f=fixture();
  f.ask(open);change(f);
  assert.match(f.ask('try two days'),/expired or the reports changed/);
  assert.equal(f.api.ownsPractice('try two days'),false);
 }
 const f=fixture();
 f.ask(open);f.api.release();
 assert.equal(f.api.ownsPractice('first missed week'),false);
 f.data.paused=true;
 assert.match(f.ask(open),/paused/);
});
