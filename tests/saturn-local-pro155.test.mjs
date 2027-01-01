import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

async function fixture({plans=['no','yes','no','no','no'],moods=['rushed','rushed','calm','calm','calm'],offsets=[]}={}){
 const time=Date.UTC(2026,5,2,10),disk=new Map([['ms-acct','{"u":"alice"}']]);
 const rows=plans.map((plan,i)=>({plan,mood:moods[i],symbol:'gold',closedAt:new Date(time-(offsets[i]??i)*60000).toISOString(),
  lesson:'private lesson',id:'hidden-id-'+i}));
 let reads=0;
 const world={journal(){reads++;return rows;},alerts:()=>[],events:()=>[],lines:()=>[]};
 const store=()=>({getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)});
 const c=P.create({u:'alice',world,store,desk:{key:k=>k,name:k=>k},now:()=>time});
 assert.match(await c.suggest({market:'gold'}),/show the marks/);
 const saved=JSON.stringify([...disk]);
 return {ask(q){
  const answer=c.heard(q)?.text;
  assert.doesNotMatch(answer,/private lesson|hidden-id/);
  assert.equal(reads,1);
  assert.equal(JSON.stringify([...disk]),saved);
  return answer;
 },rows};
}
test('track adjacent marks in chronological direction with original numbering',async()=>{
 const {ask,rows}=await fixture();
 rows[1].plan='no';
 assert.match(ask('what happened after a match?'),/4 of 4.*2 repeated and 1 switched away.*1 switched to/s);
 assert.match(ask('show a break pair'),/entry 3 .*entry 2 .*calm → rushed.*helped/s);
 assert.match(ask('why those two?'),/consecutively/);
 assert.match(ask('which entry preceded entry one?'),/start.*entry 2 .*entry 1/s);
 assert.match(ask('what happened after entry one?'),/No later/);
});
test('filter cursor survives a summary and does not wrap',async()=>{
 const {ask}=await fixture();
 assert.match(ask('first repeat pair'),/pair 1 of 2/);
 ask('show journal transitions');
 assert.match(ask('next pair'),/pair 2 of 2/);
 assert.match(ask('another example'),/kept your selection/);
 assert.match(ask('compare them'),/pair 2 of 2/);
 assert.match(ask('previous pair'),/pair 1 of 2/);
});
test('gaps never join across exclusions or missing marks, including a tie just outside the window',async()=>{
 const {ask}=await fixture({plans:['no','no','no',null,'no','yes'],offsets:[0,1,2,3,4,4]});
 assert.match(ask('show sequence gaps'),/2 skipped.*missing mark.*tied close time/s);
 ask('exclude entry two');
 assert.match(ask('show consecutive entries'),/0 of 4.*Temporary edits/s);
 assert.match(ask('what came before entry one?'),/excluded entry/);
 ask('undo review change');
 assert.match(ask('show consecutive entries'),/2 of 4/);
});
test('mood review uses the plan only as secondary context',async()=>{
 const {ask}=await fixture({plans:['yes','yes','yes',null,'yes'],moods:['rushed','rushed','calm','rushed','calm']});
 assert.match(ask('what happened after a missed plan?'),/review follows the mood/);
 assert.match(ask('show a break pair'),/entry 4 .*entry 3 .*Plan marks in order — unknown → followed/s);
 ask('mark entry three as a match');
 assert.match(ask('show journal transitions'),/3 repeated and 0 switched away/);
});
