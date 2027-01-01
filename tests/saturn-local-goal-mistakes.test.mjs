import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(){
 const day=Date.UTC(2026,11,20)/86400000;
 const row=(id,kind,text,missed,kept=[])=>({id,kind,text,at:day-21,days:missed.map(x=>day-x),kept:kept.map(x=>day-x)});
 const items=[
  row(1,'mistake','chasing Gold',[0,2,2,3,5,8,9,-1],[1,4,6,8,9]),
  row(2,'goal','Wait for Gold confirmation',[0,2,4,6,8,9,-1],[1,3,8]),
  row(3,'mistake','chasing NAS100',[0,2,4,6]),
  row(4,'mistake','overtrading',[0,2,4,6])
 ];
 items[0].works='a written checklist';
 const c=coach.create({u:'alice',now:()=>new Date(2026,11,20,12).getTime(),
  store:()=>({getItem:()=>JSON.stringify({items}),setItem(){assert.fail('read only');}})});
 return {items,release:c.release,ask(q){c.heard(q);return c.turn(q)?.text;}};
}
test('same-day recurrence compares only clear reports within the named market',()=>{
 const {ask}=fixture();
 ask('review goal 2');
 const reply=ask('Which mistakes recur when I miss it?');
 assert.match(reply,/2 of 4 paired days. 20 Dec, 18 Dec/);
 assert.match(reply,/met the goal — 1 of 2/);
 assert.match(reply,/written checklist/);
 assert.doesNotMatch(reply,/NAS100|overtrading|12 Dec|11 Dec/);
});
test('next-day review matches calendar neighbours and skips tomorrow',()=>{
 const {ask}=fixture();
 ask('which mistakes recur when I miss goal 2?');
 const reply=ask('What about the next day?');
 assert.match(reply,/2 of 3 paired days/);
 assert.match(reply,/16 Dec → 17 Dec, 14 Dec → 15 Dec/);
 assert.doesNotMatch(reply,/21 Dec/);
 assert.match(ask('what about the same day?'),/2 of 4 paired days/);
 assert.match(ask('what about days I kept it?'),/No mistake has two matching reports/);
});
test('missing and contradictory reports do not create a repeat',()=>{
 const {items,ask}=fixture();
 items[0].kept.push(items[0].days[0]);
 assert.match(ask('what mistakes did I repeat when I missed goal 2?'),/No mistake has two matching reports/);
 assert.match(ask('which mistakes recur when I miss goal 1?'),/Choose a saved/);
});
test('follow-ups cannot jump to a renamed goal or a new conversation',()=>{
 const {ask,items,release}=fixture();
 ask('which mistakes recur when I miss goal 2?');
 items[1].text='another goal';
 assert.equal(ask('what about the next day?'),undefined);
 ask('which mistakes recur when I miss goal 2?');
 release();
 assert.equal(ask('what about the next day?'),undefined);
});
