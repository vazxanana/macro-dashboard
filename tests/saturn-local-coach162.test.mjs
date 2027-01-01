import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(slips=[4,5,10,15,16,20],avoided=[3,9,11,14,16,19]){
 const d=Date.UTC(2026,11,30)/86400000,date=n=>d-30+n;
 let clock=new Date(2026,11,30,12).getTime(),writes=0;
 const item={kind:'mistake',text:'chasing gold',id:4,at:date(1),works:'check confirmation',
  days:slips.map(date),kept:avoided.map(date)};
 const api=coach.create({u:'local',now:()=>clock,store:()=>({
  getItem:()=>JSON.stringify({items:[item]}),setItem:()=>{writes++;}
 })});
 const ask=q=>{
  assert.ok(api.ownsPractice(q),q);
  api.heard(q);
  const answer=api.practiceFollowup(q);
  assert.equal(answer?.private,true,q);
  assert.equal(writes,0);
  return answer.text;
 };
 return {ask,item,d,tick:ms=>clock+=ms};
}
const open='what usually came before my slips for mistake one';
test('review all lead-ups even when the two latest days are missing',()=>{
 const {ask}=fixture();
 assert.match(ask(open),/3\. avoided → slip • 4 matches • 1 slipped, 1 avoided, 1 missing, 1 conflicting/);
 assert.match(ask('which pattern had the most slips'),/Pattern 3 • 1 recorded slip/);
 assert.match(ask('show two-day exclusions'),/17 Dec • 16 Dec conflicting/);
 assert.match(ask('open pattern three'),/19 Dec avoided → 20 Dec slip → 21 Dec missing/);
 assert.match(ask('show pattern bounds'),/1 slip among 2 clear outcomes.*1 to 3 of 4/s);
 assert.match(ask('back to my actual pattern'),/28 Dec missing → 29 Dec missing/);
});
test('find an opposite outcome without changing the selected example or assuming tactic use',()=>{
 const {ask}=fixture();
 ask(open);ask('select pattern 3');
 assert.match(ask('first repeat example'),/5 Dec slip/);
 assert.match(ask('show the nearest counterexample'),/5 Dec slip.*11 Dec avoided.*check confirmation.*either day/s);
 assert.match(ask('next avoided example'),/11 Dec avoided/);
 ask('next unknown example');
 assert.match(ask('compare the closest opposite outcome'),/Choose a clear example/);
});
test('sample separate windows by calendar order and restore overlapping examples',()=>{
 const {ask}=fixture([10,11,12,13,14,15,16],[]);
 ask('compare all two-day patterns for mistake one');
 assert.match(ask('open pattern one'),/6 matches/);
 assert.match(ask('show separate examples'),/4 overlapping windows left out.*2 matches.*17 Dec missing.*14 Dec slip/s);
 assert.match(ask('first repeat example'),/14 Dec slip/);
 assert.match(ask('include overlapping examples'),/6 matches/);
 assert.match(ask('first repeat example'),/12 Dec slip/);
});
test('handle ties, changed records, and original follow-up deadline',()=>{
 const {ask}=fixture([1,2,3,8,9],[7]);
 assert.match(ask(open),/Mistake 1/);
 assert.match(ask('most common lead-up'),/Tied patterns 1, 3/);
 for(const change of [f=>f.tick(120000),f=>f.item.days.push(f.d-4)]){
  const f=fixture();
  f.ask(open);f.ask('open pattern three');change(f);
  assert.match(f.ask('show pattern bounds'),/expired or the reports changed/);
 }
});
