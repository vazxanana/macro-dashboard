import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,20)/86400000;
 let now=new Date(2026,11,20,12).getTime();
 const item=(id,kind,text,days,kept=[])=>({id,kind,text,at:d-20,days:days.map(n=>d-n),kept:kept.map(n=>d-n)});
 const record={items:[
  item(4,'goal','Wait for Gold confirmation',[0,2,4,6,8],[1,3,8]),
  item(6,'mistake','chasing Gold',[0,2,2,3,5,8],[1,4,6,8]),
  item(7,'mistake','overtrading NAS100',[0,2,4,6]),
  item(8,'mistake','overtrading Gold',[2,4],[3])
 ]};
 record.items[1].works='review the checklist';
 const c=Coach.create({u:'practice',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('no practice writes')
 })});
 const ask=q=>{c.heard(q);return c.turn(q)?.text||'';};
 return {record,c,ask,tick:ms=>now+=ms};
}
const direct='give me a practice drill for mistakes linked to goal 1';
const review='which mistakes recur when I miss goal 1?';
test('drill uses only clear paired reports in the named market',()=>{
 const {ask,c}=fixture();
 assert.equal(c.ownsPractice(direct),true);
 const answer=ask(direct);
 assert.match(answer,/chasing Gold.*4 paired days.*2 times.*20 Dec, 18 Dec.*confirmation.*review the checklist/s);
 assert.doesNotMatch(answer,/NAS100|12 Dec/);
 assert.match(ask('why?'),/Goal met.*1 slip on 2 paired days/);
 assert.match(ask('compare those days'),/16 Dec.*goal missed, mistake avoided/s);
});
test('the choice is relative to the displayed results and survives guided practice',()=>{
 const {ask,c}=fixture();
 assert.match(ask(review),/practise the second one/);
 assert.match(ask('practise the second one'),/overtrading Gold.*session limit/s);
 assert.match(ask('compare those days'),/17 Dec.*goal met, mistake avoided/);
 assert.match(ask('walk me through it'),/Reflection 1.*overtrading Gold/);
 assert.match(ask('next question'),/17 Dec/);
 ask('pause reflection');
 assert.ok(c.pausedReview());
 assert.match(ask('resume reflection'),/Reflection 2/);
 assert.match(ask('next'),/separate evidence.*Wait for Gold/);
 assert.match(ask('next'),/No report was added/);
});
test('next-day exercise keeps the two distinct calendar days',()=>{
 const {ask}=fixture();
 ask(review);
 ask('what about the next day?');
 assert.match(ask('practise that pattern'),/16 Dec → 17 Dec, 14 Dec → 15 Dec/);
 ask('something else');
 assert.match(ask('guide me'),/16 Dec/);
 assert.match(ask('next'),/17 Dec/);
});
test('two reported slips can be compared when no paired avoidance exists',()=>{
 const {record,ask}=fixture();
 record.items[1].kept=[];
 ask(direct);
 assert.match(ask('compare those days'),/No paired avoidance.*20 Dec and 18 Dec/s);
});
test('changed evidence, account pause, topic switch and time limit invalidate drills',()=>{
 for(const change of [f=>f.record.items[1].days.push(1),f=>f.record.paused=true,f=>f.tick(120000),f=>f.ask('unrelated')]){
  const f=fixture();
  f.ask(review);
  change(f);
  assert.doesNotMatch(f.ask('practise that pattern'),/Practice for|review the checklist/);
 }
});
test('insufficient evidence cannot become practice, even when a hidden result exists',()=>{
 const {record,ask}=fixture();
 record.length='short';
 ask(review);
 assert.match(ask('practise the second one'),/wasn’t in/);
 record.items[0].days.length=1;
 assert.match(ask(direct),/at least two clear goal reports/);
 assert.doesNotMatch(ask('walk me through it'),/Reflection/);
});
