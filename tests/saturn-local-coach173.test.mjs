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
test('distinguish single date ties, reversals and stable ordering',()=>{
 const {ask,c}=fixture();ask(drill);
 assert.ok(c.ownsPractice('does one day drive this?'));
 const report=ask('does one day drive this?');
 assert.match(report,/Goal missed — 2 of 3.*Goal met — 1 of 2/s);
 assert.match(report,/Produces a tie • 20 Dec, 18 Dec/);
 assert.match(report,/Reverses the ordering • 19 Dec/);
 assert.match(ask('compare without yesterday'),/Goal met — 1 of 1.*ordering reverses/s);
 assert.match(ask('what if I avoided it today?'),/Goal missed — 1 of 3.*ordering reverses/s);
 assert.match(ask('what if I met the goal today?'),/Goal missed — 1 of 2.*Goal met — 2 of 3/s);
 assert.match(ask('compare without today'),/Goal missed — 1 of 2.*difference disappears/s);
 assert.match(ask('show paired dates'),/2 of 3 paired days/);
});
test('drop all instances of a weekday together and distinguish insufficient evidence',()=>{
 const {ask,goal,mistake,d}=fixture();
 goal.days.push(d-7);mistake.days.push(d-7);ask(drill);
 assert.match(ask('does one weekday drive the pattern?'),/goal weekday.*sunday/s);
 assert.match(ask('compare without Sundays'),/Without 20 Dec, 13 Dec.*1 of 2/s);
 goal.kept=[d-1];ask(drill);
 assert.match(ask('which dates change the comparison?'),/Leaves one outcome empty • 19 Dec/);
 assert.match(ask('compare without yesterday'),/comparison unavailable/);
});
test('no hypothetical reclassification of unknown or conflicting records',()=>{
 const {ask,mistake}=fixture();ask(drill);
 assert.match(ask('what if I slipped on 15 Dec?'),/No clear pair.*conflicting reports/s);
 assert.match(ask('compare without 14 Dec'),/No clear pair.*mistake missing/s);
 assert.match(ask('compare without 1 Jan'),/within the last 14 days/);
 mistake.text='changed';
 assert.doesNotMatch(ask('does one date drive this?'),/Recorded slips|Gold/);
});
test('a following day trial uses the selected goal date and excludes pending observations',()=>{
 const {ask,mistake,d}=fixture();
 mistake.days.push(d-1);mistake.kept=mistake.kept.filter(n=>n!==d-1&&n!==d-5);
 mistake.kept.push(d-7);
 ask('which mistakes recur the day after I miss goal 1?');
 assert.match(ask('compare without today'),/No clear pair.*following day pending/s);
 assert.match(ask('what if I slipped on 12 Dec?'),/12 Dec → 13 Dec.*No reports changed/s);
});
