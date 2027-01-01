import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(){
 let now=new Date(2027,0,16,12).getTime();
 const day=Date.UTC(2027,0,16)/864e5;
 const data={items:[]};
 const add=(text,a,b,kind='mistake')=>data.items.push({text,id:data.items.length+1,at:day-15,kind,days:a.map(d=>day-d),kept:b.map(d=>day-d)});
 add('Follow my plan',[2,4,6,8],[3,5,7,9],'goal');
 const c=coach.create({u:'private',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('unexpected write')})});
 return {data,add,advance:ms=>now+=ms,ask(q){c.heard(q);return c.turn(q).text;}};
}
test('same-date comparisons disclose asymmetric coverage and retain the requested pair across follow-ups',()=>{
 const p=fixture();
 p.add('Rush entries',[2,4,6],[8,3,5,7,9]);
 p.add('Ignore checklist',[2,4],[6,3,5]);
 p.add('Skip notes',[2,6],[4,3,5]);
 p.ask('rank my mistakes for goal 1');
 assert.match(p.ask('compare mistakes 4 and 2'),/3 common dates.*1 date.*2 common dates.*mistake 2 has a larger.*33.3/s);
 assert.match(p.ask('which days did they differ?'),/Only mistake 2 — 12 Jan/);
 assert.match(p.ask('when did both happen?'),/Both slips — 14 Jan, 10 Jan/);
});
test('drop-one sensitivity and guided practice stay on the selected saved number beyond the initial list',()=>{
 const p=fixture();
 for(const label of ['Rush entries','Skip my plan','Ignore cues','Skip notes'])p.add(label,[2,4,6],[8,3,5,7,9]);
 p.ask('rank my mistakes for goal 1');
 assert.match(p.ask('show the full ranking'),/Mistake 5.*Skip notes/);
 assert.match(p.ask('what about the last one?'),/Mistake 5/);
 assert.match(p.ask('which dates matter most?'),/66.7 percentage points.*14 Jan, 12 Jan, 10 Jan/s);
 assert.match(p.ask('practise that one'),/Practice for .*Skip notes/);
 assert.match(p.ask('walk me through it'),/Reflection 1 of 3/);
});
test('do not infer missing outcomes or replace a selection on an unknown mistake',()=>{
 const p=fixture();
 p.add('Rush entries',[2,4],[3,5]);
 p.add('Skip notes',[6,8],[7,9]);
 p.ask('rank my mistakes for goal 1');
 assert.match(p.ask('compare the top two'),/Too few shared dates/);
 assert.match(p.ask('focus on mistake 3'),/Skip notes/);
 assert.match(p.ask('what about mistake 7'),/unchanged/);
 assert.match(p.ask('show the paired dates'),/Skip notes/);
});
test('following-day comparisons retain both dates and never extend the original deadline',()=>{
 const p=fixture();
 p.add('Rush entries',[1,3,5],[2,4,6]);
 p.add('Skip notes',[1,3],[2,4,5,6]);
 p.ask('which mistakes recur the day after i miss goal 1');
 p.ask('which one should i work on first');
 p.advance(119999);
 assert.match(p.ask('when did both happen?'),/14 Jan → 15 Jan/);
 p.advance(1);
 assert.match(p.ask('show the full ranking'),/changed or expired/);
});
