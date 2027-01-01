import {test} from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(...items){
 const now=new Date(2026,11,20,12).getTime(),d=Date.UTC(2026,11,20)/86400000;
 const saved=JSON.stringify({items:items.map(([text,days,kept=[]],idx)=>({
  id:idx+1,at:d-15,kind:'mistake',text,days:days.map(x=>d-x),kept:kept.map(x=>d-x)
 }))});
 const c=coach.create({u:'alice',now:()=>now,store:()=>({getItem:()=>saved,setItem(){throw Error('read only');}})});
 return q=>{c.heard(q);return c.turn(q)?.text;};
}
test('comparisons distinguish gaps and conflicting reports from clear avoidance',()=>{
 const ask=fixture(['chasing entries',[5,8,9,9,14,-1,3],[0,1,3,7]],['overtrading',[1,2]]);
 const reply=ask('am I getting better at chasing?');
 assert.match(reply,/happened on 1 of 3 reported days, avoided on 2/);
 assert.match(reply,/happened on 2 of 3 reported days, avoided on 1/);
 assert.match(reply,/larger share/);
 assert.match(reply,/avoided for 2 consecutive days/);
 assert.equal(ask('how am I doing with that?'),reply);
});
test('an old report does not imply a current streak or a trend',()=>{
 const ask=fixture(['chasing entries',[7,9]]);
 const reply=ask('my progress on chasing');
 assert.match(reply,/Last 7 days — no reports/);
 assert.match(reply,/Too few/);
 assert.doesNotMatch(reply,/consecutive/);
});
test('overlap needs two distinct shared days and excludes conflicts',()=>{
 const ask=fixture(['chasing entries',[0,0,2,3,4],[4]],['overtrading',[0,0,2,4]],['revenge trading',[0,0,4],[4]]);
 const reply=ask('which mistakes happen together?');
 assert.match(reply,/chasing entries.*overtrading.*2 shared days/);
 assert.doesNotMatch(reply,/revenge/);
 assert.match(reply,/which came first/);
});
test('market-specific requests avoid mixing similarly named mistakes',()=>{
 const ask=fixture(['chasing gold',[1,2]],['chasing nasdaq',[2,3]]);
 assert.match(ask('how am I doing with chasing'),/Which mistake/);
 const reply=ask('how am I doing with chasing NAS100');
 assert.match(reply,/chasing nasdaq/);
 assert.doesNotMatch(reply,/gold/);
});
