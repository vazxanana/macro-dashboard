import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

async function fixture(marks=['yes','no',null,'no','no'],moods=false){
 let time=Date.UTC(2026,5,2,10),reads=0;
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const entries=marks.map((v,i)=>({
  symbol:'gold',closedAt:new Date(time-Math.floor(i/2)*60000).toISOString(),id:'private-id-'+i,
  lesson:'secret note',plan:moods?'yes':v,mood:moods?v:'calm'
 }));
 const store=()=>({getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)});
 const world={journal(){reads++;return entries;},alerts:()=>[],events:()=>[],lines:()=>[]};
 const c=P.create({u:'alice',store,world,desk:{key:k=>k,name:k=>k},now:()=>time});
 assert.match(await c.suggest({market:'gold'}),/show the marks/);
 const state=JSON.stringify([...disk]);
 return {ask:q=>c.heard(q)?.text,entries,tick:ms=>time+=ms,unchanged(){
  assert.equal(reads,1);
  assert.equal(JSON.stringify([...disk]),state);
 }};
}

test('show and explain the actual contrasting pair even when times tie',async()=>{
 const {ask,unchanged,entries}=await fixture();
 assert.match(ask('what should I review?'),/Compare entry 2.*entry 1/);
 entries[0].plan='no';
 const answer=ask('compare those two');
 assert.match(answer,/entry 2 .*entry 1 .*Only entry 2 matches.*close times tie/);
 assert.doesNotMatch(answer,/private-id|secret note/);
 assert.match(ask('why the first one?'),/entry 2 .*matches/);
 assert.match(ask('why entry one?'),/entry 1 .*known contrast/);
 assert.match(ask('what changed?'),/cannot explain the cause/);
 unchanged();
});
test('rotate the matching entry while retaining the contrast and stop at the end',async()=>{
 const {ask}=await fixture();
 ask('what should I compare?');
 assert.match(ask('give me another example'),/entry 4 .*entry 1/);
 assert.match(ask('show me'),/Only entry 4 matches/);
 assert.match(ask('another pair'),/entry 5 .*entry 1/);
 assert.match(ask('another pair'),/No more examples/);
});
test('explicit comparisons respect exclusions and edited marks without repeating a pair',async()=>{
 const {ask,unchanged}=await fixture();
 ask('show the marks');
 assert.match(ask('compare entries 2 and 3'),/no mark/);
 ask('exclude entry 4');
 assert.match(ask('compare entries 2 and 4'),/excluded/);
 ask('mark entry 3 as missed');
 assert.match(ask('compare entry two with entry three'),/edited in review.*same mark/);
 assert.match(ask('compare entries 1 and 2'),/Only entry 2 matches/);
 assert.match(ask('why that pair?'),/You chose this pair/);
 assert.match(ask('another example'),/entry 3 .*entry 1/);
 assert.match(ask('another example'),/entry 5 .*entry 1/);
 assert.match(ask('another example'),/No more examples/);
 unchanged();
});
test('lack of a contrasting mood never implies a specific second mood or a cause',async()=>{
 const {ask}=await fixture(['rushed','rushed','rushed',null],true);
 ask('what can I compare?');
 assert.match(ask('show me'),/No included entry has a known opposite mark/);
 assert.match(ask('another one'),/Review entry 2/);
 assert.match(ask('why the second one?'),/only one entry/);
});
test('review changes retire the old comparison',async()=>{
 const {ask}=await fixture();
 ask('show the marks');
 ask('what should I compare?');
 ask('exclude entry 2');
 assert.equal(ask('compare those two'),undefined);
});
test('the original deadline still applies after navigation',async()=>{
 const {ask,tick}=await fixture();
 ask('give me a review question');
 tick(599999);
 assert.match(ask('another example'),/entry 4/);
 tick(1);
 assert.equal(ask('show me'),undefined);
});
