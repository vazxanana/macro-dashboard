import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,30)/86400000;
 let now=new Date(2026,11,30,12).getTime(),writes=0;
 const g={kind:'goal',id:40,at:d-25,text:'keep a journal',
  kept:[d,d,d-2,d-4,d-8,d-11,d+1],days:[d-1,d-3,d-4,d-5,d-6]};
 const m={kind:'mistake',id:72,at:d-9,text:'chasing breakouts',
  days:[d,d,d-1,d-4,d-5,d-8,d-11,d+1],kept:[d-2,d-3,d-5]};
 const data={items:[g,{kind:'habit',text:'read notes',id:10,at:d-8},m]};
 const coach=C.create({u:'sam',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(data),setItem:()=>writes++
 })});
 return {g,m,data,d,coach,writes:()=>writes,tick:ms=>now+=ms,
  ask:q=>{coach.heard(q);return coach.turn(q)?.text||'';}};
}
test('pair uses original list numbers, dates and four distinct outcomes without saving',()=>{
 const f=fixture(),r=f.ask('Compare goal 1 with mistake 3');
 assert.match(r,/5 of 10 days with clear reports/);
 assert.match(r,/Reported slip — goal met on 2 of 3 days/);
 assert.match(r,/Reported avoidance — goal met on 1 of 2 days/);
 assert.match(r,/Met despite a slip — 30 Dec, 22 Dec/);
 assert.match(r,/Missed despite avoidance — 27 Dec/);
 assert.match(r,/Missed with a slip — 29 Dec/);
 assert.match(r,/Met and avoided — 28 Dec/);
 assert.match(r,/cannot show cause/);
 assert.doesNotMatch(r,/19 Dec|31 Dec/);
 const gaps=f.ask('which days were excluded?');
 assert.match(gaps,/Conflicting reports — 26 Dec, 25 Dec/);
 assert.match(gaps,/Missing one or both reports — 24 Dec, 23 Dec, 21 Dec/);
 assert.equal(f.writes(),0);
});
test('comparison window and targeted follow-ups preserve both references',()=>{
 const f=fixture();f.data.length='short';
 assert.match(f.ask('compare mistake #3 and goal #1'),/5 of 10 days/);
 assert.match(f.ask('what about the last seven days?'),/4 of 7 days/);
 const detail=f.ask('Which days did I meet it despite a slip?');
 assert.match(detail,/Met despite a slip — 30 Dec/);
 assert.doesNotMatch(detail,/22 Dec|Missed despite avoidance/);
 assert.match(f.ask('which days did I miss the goal despite avoiding that mistake?'),/Missed despite avoidance — 27 Dec/);
 assert.match(f.ask('show paired dates'),/Met and avoided — 28 Dec/);
});
test('missing or conflicting reports never become avoided mistakes',()=>{
 const f=fixture();f.m.days=[f.d];f.m.kept=[f.d];
 assert.match(f.ask('Compare goal 1 and mistake 3'),/No shared reports/);
 assert.match(f.ask('which days were excluded?'),/Conflicting reports — 30 Dec/);
 assert.match(f.ask('compare goal 1 with mistake 2'),/Choose a current goal/);
 f.m.at=f.d+1;
 assert.match(f.ask('compare goal 1 with mistake 3'),/valid tracking dates/);
});
test('paused memory, changed items, unrelated turns and expired context cannot expose dates',()=>{
 for(const mode of ['paused','renamed','expired','other','released']){
  const f=fixture();f.ask('compare goal 1 and mistake 3');
  if(mode==='paused')f.data.paused=true;
  if(mode==='renamed')f.m.text='another mistake';
  if(mode==='expired')f.tick(600000);
  if(mode==='other')f.ask('thanks');
  if(mode==='released')f.coach.release();
  assert.doesNotMatch(f.ask('show paired dates'),/Dec|chasing breakouts|keep a journal/,mode);
  assert.equal(f.writes(),0);
 }
});
