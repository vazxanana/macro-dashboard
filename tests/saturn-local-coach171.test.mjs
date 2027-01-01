import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,20)/86400000;
 let now=new Date(2026,11,20,12).getTime();
 const row=(id,kind,text,days,kept)=>({id,kind,text,at:d-15,days:days.map(n=>d-n),kept:kept.map(n=>d-n)});
 const goal=row(1,'goal','Wait for Gold confirmation',[0,2,4,6,8],[1,3,5]);
 const mistake=row(2,'mistake','chasing Gold',[0,2,3,5],[1,4,5]);
 const data={items:[goal,mistake]};
 const c=Coach.create({u:'paired',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('read only')})});
 function ask(q){c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';}
 return {ask,goal,mistake,d,data,c,expire:()=>now+=120000};
}
const drill='give me a practice drill for mistakes linked to goal 1';
test('hold goal outcome fixed and navigate nearest contrasts without inventing avoidance',()=>{
 const {ask,c}=fixture();ask(drill);
 assert.ok(c.ownsPractice('find a fair comparison'));
 assert.match(ask('find a fair comparison'),/Match 1 of 2.*missed both times.*slip 18 Dec, avoided 16 Dec.*2 days apart/s);
 assert.match(ask('next matched pair'),/slip 20 Dec, avoided 16 Dec/);
 assert.match(ask('next matched pair'),/kept your selection/);
 assert.match(ask('why these dates?'),/Match 2.*smallest gap/s);
 assert.match(ask('previous matched pair'),/Match 1/);
 assert.match(ask('compare days I met the goal'),/met both times.*slip 17 Dec, avoided 19 Dec/s);
});
test('weekday match requires actual weekday alignment',()=>{
 const {ask,goal,mistake,d}=fixture();ask(drill);
 assert.match(ask('compare same weekdays'),/No same-weekday match/);
 goal.days.push(d-7);mistake.kept.push(d-7);ask(drill);
 assert.match(ask('match by weekday'),/slip 20 Dec, avoided 13 Dec.*Same weekday/s);
});
test('matched rehearsal keeps both dates through pause and resumes without writing',()=>{
 const {ask}=fixture();ask(drill);ask('compare a slip with an avoidance');
 assert.match(ask('practise this match'),/Reflection 1.*18 Dec.*16 Dec/s);
 ask('pause reflection');assert.match(ask('resume reflection'),/Reflection 1/);
 assert.match(ask('next question'),/Reflection 2.*18 Dec and 16 Dec/s);
 assert.match(ask('next question'),/Reflection 3.*Wait for Gold.*chasing Gold/s);
 assert.match(ask('next question'),/No report was added/);
});
test('following-day comparison uses report dates and rejects stale selections',()=>{
 const {ask,mistake,d}=fixture();
 mistake.days.push(d-1);mistake.kept=mistake.kept.filter(n=>n!==d-1&&n!==d-5);
 mistake.kept.push(d-7);
 ask('which mistakes recur the day after I miss goal 1?');
 assert.match(ask('find a matched comparison'),/14 Dec → 15 Dec.*12 Dec → 13 Dec/);
 mistake.text='changed';
 assert.doesNotMatch(ask('practise this match'),/Gold|Reflection 1/);
});
