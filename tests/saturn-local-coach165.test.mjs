import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function setup(){
 const now=new Date(2027,0,16,12).getTime(),d=Date.UTC(2027,0,16)/864e5;
 const days=indices=>indices.map(i=>d-i);
 const items=[];
 function add(text,a,b,kind='mistake'){
  items.push({text,id:items.length+1,at:d-15,kind,days:days(a),kept:days(b)});
 }
 add('Follow my plan',[2,4,6,8],[3,5,7,9],'goal');
 const data={items};
 const c=coach.create({u:'private',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('unexpected write')})});
 return {data,add,ask(q){c.heard(q);return c.turn(q).text;}};
}
test('prioritise a reliable difference over a more frequent everyday slip',()=>{
 const p=setup();
 p.add('Chase moves',[2,4,6,8,3,5,7,9],[]);
 p.add('Rush entries',[2,4,6],[8,3,5,7,9]);
 const result=p.ask('Which mistake should I work on first for goal 1?');
 assert.match(result,/Mistake 3.*75.0 percentage points.*66.6/);
 assert.match(result,/No higher slip rate.*Chase moves/);
 assert.match(p.ask('practise the first one'),/Practice for .*Rush entries/);
});
test('one date can erase the difference and contradictory reports are excluded',()=>{
 const p=setup();
 p.add('Skip notes',[2,4,3],[5]);
 p.add('Repeat entry',[2,4,4,6],[2,6,3,5]);
 const result=p.ask('rank my mistakes for goal 1');
 assert.match(result,/No clear first choice/);
 assert.match(result,/Removing one day.*Skip notes/);
 assert.match(result,/Need two paired reports.*Repeat entry/);
});
test('recheck the complete ranking before selecting a tied result',()=>{
 const p=setup();
 p.add('Rush entries',[2,4],[3,5]);
 p.add('Chase moves',[2,4],[3,5]);
 assert.match(p.ask('rank my mistakes for goal 1'),/Tied for first.*mistake 2, mistake 3/);
 p.add('New mistake',[2,4,6],[3,5,7]);
 assert.match(p.ask('practise the second one'),/changed or expired/);
});
test('keep the following-day comparison and respect a pause',()=>{
 const p=setup();
 p.add('Rush entries',[1,3,5],[2,4,6]);
 p.ask('which mistakes recur the day after i miss goal 1');
 assert.match(p.ask('which one should i work on first'),/following calendar day.*Mistake 2/s);
 p.data.paused=true;
 assert.doesNotMatch(p.ask('rank my mistakes for goal 1'),/Rush entries/);
});
