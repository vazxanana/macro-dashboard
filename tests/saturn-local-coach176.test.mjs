import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function page(kind='mistake'){
 let now=new Date(2027,0,16,12).getTime();
 const today=Date.UTC(2027,0,16)/864e5;
 const row={kind,id:1,text:'Follow the checklist',at:today-14,works:'Read my notes aloud',
  days:[3,7,11,13,14].map(d=>today-d),kept:[0,1,2,4,5,6,8,9,10,12].map(d=>today-d)};
 const data={items:[row]};
 const c=coach.create({u:'private',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('unexpected write')})});
 return {row,data,today,advance:ms=>now+=ms,ask(q){assert.ok(c.ownsPractice(q),q);c.heard(q);return c.practiceFollowup(q).text;}};
}
const begin='show gaps between slips for mistake one';
test('separate elapsed time from completed days on track and preserve ties',()=>{
 const {ask}=page();
 assert.match(ask(begin),/4 complete gaps.*earliest 2 gaps 0.5, latest 2 gaps 3 \(longer\)/s);
 assert.match(ask('longest gap'),/Tied gaps • 1, 2.*10 Jan, 11 Jan, 12 Jan/s);
 assert.match(ask('previous gap'),/Gap 2/);
 assert.match(ask('next gap'),/Gap 1/);
 assert.match(ask('shortest gap'),/0 days on track.*consecutive/s);
 assert.match(ask('how long since my last slip?'),/3 days on track.*above the median of 2 days/s);
 assert.match(ask('how can i extend that gap?'),/Read my notes aloud/);
});
test('missing and contradictory days remain unresolved and duplicates count once',()=>{
 const {row,today,ask}=page('goal');
 row.kept=row.kept.filter(d=>d!==today-5&&d!==today-1);
 row.days.push(today-4,today-11,today+1,today-16);
 assert.match(ask('show gaps between misses for goal 1'),/5 clear misses.*3 complete gaps, 1 excluded.*need four/s);
 assert.match(ask('which gaps were excluded?'),/missing 11 Jan.*conflicting 12 Jan/);
 assert.doesNotMatch(ask('show completed gaps'),/Gap 1 /);
 assert.match(ask('inspect gap 1'),/Goal met • 10 Jan.*excluded/s);
 assert.match(ask('what about my current gap?'),/missing 15 Jan/);
});
test('reload reports before every continuation and respect pause and expiration',()=>{
 const a=page();a.ask(begin);a.row.kept.pop();
 assert.match(a.ask('show repeat intervals'),/Choose a current number/);
 const b=page();b.ask(begin);b.advance(600000);
 assert.match(b.ask('inspect gap 1'),/Choose a current number/);
 const c=page();c.ask(begin);c.data.paused=true;
 assert.match(c.ask('show repeat intervals'),/paused/);
});
