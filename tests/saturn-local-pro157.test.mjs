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
test('use actual elapsed close times and separate repeat denominators',async()=>{
 const {ask,rows}=await fixture({offsets:[0,5,25,30,80]});
 rows[2].closedAt=rows[0].closedAt;
 assert.match(ask('compare closes within five minutes'),/4 of 4.*Within 5m.*2 of 2 later marks.*repeated after 1 of 1 matching starts.*Over 5m.*1 of 2 later marks.*repeated after 1 of 2 matching starts/s);
 assert.match(ask('shortest close gap'),/2 gaps tied.*entry 2 .*entry 1 .*planned check/s);
 assert.match(ask('longest repeat gap'),/50m.*entry 5 .*entry 4 .*Matching mark repeated/s);
 assert.match(ask('gap after entry three'),/20m.*entry 3 .*entry 2 .*switched away/s);
});
test('hypothetical cutoff and summary do not change the filtered example',async()=>{
 const {ask}=await fixture({offsets:[0,5,25,30,80]});
 ask('split gaps at 5 minutes');
 assert.match(ask('first short gap'),/gap 1 of 2/);
 assert.match(ask('what if the cutoff were 1 hour?'),/Within 1h.*Hypothetical only/s);
 assert.match(ask('show close gaps'),/Within 5m/);
 assert.match(ask('next pair'),/gap 2 of 2.*within 5m/s);
 assert.match(ask('next gap'),/Selection unchanged/);
 assert.match(ask('compare them'),/gap 2 of 2/);
 assert.match(ask('compare closes within 25 hours'),/1 minute to 24 hours/);
});
test('missing, tied and excluded rows never connect previously separated closes',async()=>{
 const {ask}=await fixture({plans:['no','no','no',null,'no','yes'],offsets:[0,2,6,13,24,24]});
 assert.match(ask('compare close gaps'),/2 of 4/);
 assert.match(ask('gap before entry four'),/tied close time/);
 assert.match(ask('gap before entry three'),/missing mark/);
 ask('exclude entry two');
 assert.match(ask('compare close gaps'),/No usable consecutive/);
 ask('undo review change');
 assert.match(ask('compare close gaps'),/2 of 4/);
});
test('mood examples honor edited marks without guessing a cause',async()=>{
 const {ask}=await fixture({plans:['yes','yes','yes','yes','yes'],moods:['rushed','calm','rushed','rushed','calm'],offsets:[0,0.5,1,2,7]});
 assert.match(ask('compare closes within 1 minute'),/30s.*cannot establish cause/s);
 assert.match(ask('gap before entry one'),/cue.*rushed/);
 ask('mark entry one as not a match');
 assert.match(ask('gap before entry one'),/Neither entry matched.*Temporary edits/s);
});
