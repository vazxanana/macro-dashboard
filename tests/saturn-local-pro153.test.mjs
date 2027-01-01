import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

async function fixture(plans=['no','yes','no','no',null],moods=['rushed','rushed','rushed','calm','rushed']){
 let time=Date.UTC(2026,5,2,10),reads=0;
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const entries=plans.map((plan,i)=>({
  symbol:'gold',closedAt:new Date(time-i*60000).toISOString(),id:'private-id-'+i,
  lesson:'secret note',plan,mood:moods[i]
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

test('mood and plan fractions exclude missing fields and use only the original snapshot',async()=>{
 const {ask,entries,unchanged}=await fixture();
 entries[1].mood='secret note';
 const answer=ask('compare mood and plan');
 assert.match(answer,/4 of 5.*rushed — followed 1 of 3 .*missed 2 .*calm — followed 0 of 1/s);
 assert.doesNotMatch(answer,/private-id|secret note/);
 assert.match(ask('which entries were rushed?'),/4 included entries.*Entry 5 .*plan unmarked/s);
 assert.match(ask('show incomplete entries'),/Entry 5 — missing plan mark/);
 assert.match(ask('how often did I follow my plan when I felt rushed?'),/followed 1 of 3/);
 unchanged();
});
test('navigate contrasts without silently cycling, then recalculate with exclusions',async()=>{
 const {ask,unchanged}=await fixture();
 assert.match(ask('show a matched pair'),/entry 1 .*entry 2 .*Pair 1 of 2/);
 assert.match(ask('why those two?'),/held the recorded mood constant/);
 assert.match(ask('another pair'),/entry 3 .*entry 2 .*Pair 2 of 2/);
 assert.match(ask('next pair'),/unchanged/);
 assert.match(ask('compare those two'),/Pair 2 of 2/);
 assert.match(ask('previous pair'),/Pair 1 of 2/);
 ask('exclude entry 2');
 assert.match(ask('show a matched pair'),/No included entries/);
 ask('undo review change');
 assert.match(ask('show a matched pair'),/Pair 1 of 2/);
 unchanged();
});
test('mood pattern holds plan mark constant and never invents a replacement mood',async()=>{
 const {ask,unchanged}=await fixture(['yes','yes','yes','no','no']);
 assert.match(ask('show a same plan pair'),/entry 5 .*entry 4 .*Same plan mark/);
 ask('mark entry 5 as not a match');
 assert.match(ask('show incomplete entries'),/Entry 5 — missing exact mood/);
 assert.match(ask('compare plan by mood'),/4 of 5 .*Temporary review edits/s);
 unchanged();
});
test('unrecognized mood labels are omitted and expired reviews do not answer',async()=>{
 const {ask,tick}=await fixture(undefined,['rushed','rushed','secret note','calm',null]);
 const response=ask('show incomplete entries');
 assert.match(response,/Entry 3 — missing exact mood.*Entry 5 — missing exact mood and plan mark/s);
 assert.doesNotMatch(response,/secret note/);
 tick(600000);
 assert.equal(ask('compare mood and plan'),undefined);
});
