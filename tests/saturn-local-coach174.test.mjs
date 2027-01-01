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
test('compare only common dates and retain the existing selection',()=>{
 const p=fixture();
 p.add('Rush entries',[2,4,6],[8,3,5,7,9]);
 p.add('Ignore checklist',[2,4],[6,3,5]);
 p.add('Skip notes',[2,6],[4,3,5]);
 p.ask('rank my mistakes for goal 1');
 p.ask('focus on mistake 4');
 assert.match(p.ask('rank all on shared dates'),/across 3.*Goal missed — 3.*Goal met — 2.*Largest gap — Mistake 2/s);
 assert.match(p.ask('show shared ranking dates'),/14 Jan, 12 Jan, 10 Jan.*3 paired dates outside/s);
 assert.match(p.ask('how stable is the shared ranking'),/three shared dates/);
 assert.match(p.ask('practise that one'),/Practice for .*Skip notes/);
});
test('surface ties and dates that change leaders without misclassifying missing reports',()=>{
 const p=fixture();
 p.add('Rush entries',[2,4,6],[8,3,5,7,9]);
 p.add('Skip notes',[2,4,8],[6,3,5,7,9]);
 p.ask('rank my mistakes for goal 1');
 assert.match(p.ask('compare all on the same days'),/Tied for largest gap/);
 assert.match(p.ask('which dates change the leader'),/Without 10 Jan — highest gap for 3/);
});
test('inspect coverage bottlenecks and try one omission without persisting it',()=>{
 const p=fixture();
 p.add('Rush entries',[2,4],[3,5]);
 p.add('Ignore checklist',[2,4],[3,5]);
 p.add('Skip notes',[6,8],[7,9]);
 p.ask('rank my mistakes for goal 1');
 assert.match(p.ask('rank all on shared dates'),/Too few shared dates/);
 assert.match(p.ask('what limits the shared dates'),/Mistake 4.*14 Jan, 12 Jan/s);
 assert.match(p.ask('rank without mistake 4 on shared dates'),/across 2.*Tied/s);
 assert.match(p.ask('rank all on shared dates'),/across 3/);
 p.advance(120000);
 assert.match(p.ask('rank all on shared dates'),/expired/);
});
