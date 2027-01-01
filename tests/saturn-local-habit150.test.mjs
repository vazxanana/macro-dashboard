import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

const dates=(...days)=>days.map(x=>Date.UTC(2026,11,x)/86400000);
function fixture(){
 let clock=new Date(2026,11,29,12).getTime();
 const goal={id:5,kind:'goal',text:'daily checklist',at:dates(1)[0],kept:dates(1,8,21,27,29),days:dates(14,20,28)};
 const mistake={id:9,kind:'mistake',text:'skip checks',at:dates(1)[0],kept:dates(1,14,20,29),days:dates(8,21,27,28)};
 const record={items:[goal,mistake]};
 const c=Coach.create({u:'local',store:()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')}),now:()=>clock});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';};
 return {ask,c,record,goal,mistake,tick:()=>clock+=600000};
}
const start='compare mistake two with goal one by weekday';
test('choose a pair explicitly and use only the saved cues for each role',()=>{
 const {ask,goal,mistake}=fixture();
 goal.works='open the checklist first';
 mistake.works='take a pause';
 ask(start);
 assert.match(ask('make a recovery plan'),/Choose one matched pair/);
 assert.match(ask('check-in for pair 1'),/Sunday, 3 Jan.*open the checklist first.*take a pause.*27 Dec despite the slip.*No reminder set or progress recorded/s);
 assert.match(ask('why that plan?'),/20 Dec avoided.*27 Dec slip.*cannot show/s);
 assert.match(ask('short version'),/daily checklist.*skip checks/);
});
test('move between private steps and keep position across boundaries',()=>{
 const {ask}=fixture();
 ask(start);
 ask('show pair 2');
 assert.match(ask('how can i use that pair?'),/Tuesday, 5 Jan/);
 assert.match(ask('previous check-in step'),/first check-in step/);
 assert.match(ask('next check-in step'),/If you slip/);
 assert.match(ask('what should i record?'),/Separately.*unknown/);
 assert.match(ask('next plan step'),/last check-in step/);
 assert.match(ask('previous plan step'),/8 Dec despite the slip/);
 assert.match(ask('close the check-in'),/Closed/);
 assert.doesNotMatch(ask('why that plan?'),/daily checklist|8 Dec/);
});
test('no recovery is invented when both goal outcomes were missed',()=>{
 const {ask,goal}=fixture();
 goal.kept=dates(1,8,21,29);
 goal.days.push(...dates(27));
 ask(start);
 assert.match(ask('recovery plan for pair 1'),/missed the goal on both dates.*20 Dec/s);
 ask('what about Mondays?');
 assert.match(ask('how can i use that pair?'),/Choose one matched pair/);
});
test('withhold selected plan after cues change, pause, release or expiry',()=>{
 for(const mode of ['edit','pause','release','expire']){
  const {ask,c,goal,record,tick}=fixture();
  ask(start);ask('check-in for pair 1');
  if(mode==='edit')goal.works='different cue';
  if(mode==='pause')record.paused=true;
  if(mode==='release')c.release();
  if(mode==='expire')tick();
  assert.doesNotMatch(ask('why that plan?'),/daily checklist|27 Dec|different cue/);
 }
});
