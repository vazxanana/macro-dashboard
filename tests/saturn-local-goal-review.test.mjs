import {test} from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(){
 const now=new Date(2026,11,20,12).getTime(),day=Date.UTC(2026,11,20)/86400000;
 const row=(id,text,held,missed)=>({id,kind:'goal',at:day-18,text,kept:held.map(n=>day-n),days:missed.map(n=>day-n)});
 const items=[{...row(1,'chasing',[],[]),kind:'mistake'},
  row(2,'wait for confirmation',[1,1,2,3,7,-1],[0,3,8,9,14]),
  row(3,'journal the session',[1,7],[0,2,3]),row(4,'review notes',[],[])];
 items[1].works='a written checklist';
 const c=coach.create({u:'alice',now:()=>now,store:()=>({getItem:()=>JSON.stringify({items}),setItem(){assert.fail('read only');}})});
 return {items,release:c.release,ask(q){c.heard(q);return c.turn(q)?.text;}};
}
test('numbered coaching goals use the full memory list and compare reported shares',()=>{
 const {ask}=fixture();
 assert.match(ask('review goal 1'),/not a coaching goal/);
 const result=ask('how am I doing with goal 2?');
 assert.match(result,/held on 2 of 3 reported days/);
 assert.match(result,/held on 1 of 3 reported days/);
 assert.match(result,/larger share/);
 assert.match(result,/written checklist/);
 assert.match(result,/Conflicting reports excluded — 17 Dec/);
 assert.match(ask('which days did I miss it?'),/Missed — 20 Dec, 12 Dec, 11 Dec/);
 assert.match(ask('which days did I keep it?'),/Held — 19 Dec, 18 Dec, 13 Dec/);
});
test('pair comparison restricts the denominator to shared clear days',()=>{
 const {ask}=fixture();
 const result=ask('compare goals 2 and 3');
 assert.match(result,/4 shared days/);
 assert.match(result,/Both held — 19 Dec, 13 Dec/);
 assert.match(result,/Both missed — 20 Dec/);
 assert.match(ask('compare goal 2 with goal 4'),/no days/);
 assert.match(ask('compare goal 2 with goal 2'),/two different/);
});
test('missing activity stays unknown, and release or renamed goals invalidate date follow-ups',()=>{
 const {ask,release,items}=fixture();
 assert.match(ask('review goal 4'),/Too few reported days/);
 release();
 assert.equal(ask('which days did I keep it?'),undefined);
 ask('review goal 2');
 items[1].text='different goal';
 assert.match(ask('review that goal'),/Which saved/);
});
