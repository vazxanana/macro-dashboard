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
const range='could the missing reports change the pattern?';
test('possible reversals, two hypothetical extremes and independent review',()=>{
 const {ask,c}=fixture();ask(drill);
 assert.ok(c.ownsPractice(range));
 assert.match(ask(range),/Goal missed — 2 to 4 of 5.*Goal met — 1 to 2 of 3.*Either outcome/s);
 assert.match(ask('what if I avoided it on all the missing days?'),/2 of 5.*1 of 3.*higher when the goal was missed/s);
 assert.match(ask('what if those were all slips?'),/4 of 5.*2 of 3.*No reports changed/s);
 assert.match(ask('which missing report should I check first?'),/15 Dec.*conflicting reports.*33.3 percentage points/s);
 assert.match(ask('show paired dates'),/2 of 3 paired days.*1 of 2 paired days/s);
});
test('equal impact orders by date, and reflection position is retained',()=>{
 const {ask,mistake,d}=fixture();mistake.kept=mistake.kept.filter(n=>n!==d-5);
 ask(drill);ask('walk me through it');
 assert.match(ask('which missing day matters most?'),/equal impact.*14 Dec, 12 Dec/);
 assert.match(ask('next question'),/Reflection 2/);
});
test('following day excludes pending and untracked dates',()=>{
 const {ask,mistake,d}=fixture();mistake.at=d-5;mistake.days.push(d-1);mistake.kept=mistake.kept.filter(n=>n!==d-1);
 ask('which mistakes recur the day after I miss goal 1?');
 assert.match(ask('show paired bounds'),/following calendar day.*Goal missed — 2 to 3 of 3/s);
});
test('a possible tie differs from reversal and an absent comparison',()=>{
 const p=fixture();p.goal.days=p.goal.days.slice(0,3);
 p.ask(drill);assert.match(p.ask(range),/could tie/);
 const q=fixture();q.goal.kept=[];
 q.ask(drill);assert.match(q.ask(range),/no eligible dates.*can’t compare/s);
});
test('review fails closed on stale or changed reports and release',()=>{
 for(const change of [p=>p.expire(),p=>p.data.paused=true,p=>p.mistake.text='changed',p=>p.c.release()]){
  const p=fixture();p.ask(drill);change(p);
  assert.doesNotMatch(p.ask(range),/Gold|clear pairs/);
 }
});
