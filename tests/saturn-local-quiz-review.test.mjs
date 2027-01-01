import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function fixture(two=false){
 let now=100000,permission=true;
 const views=[],calls=[];
 const refs=[{file:'Gold.pdf',offset:10,excerpt:'Gold requires 15% confirmation.'}];
 if(two)refs.push({file:'Entry.pdf',offset:50,excerpt:'Gold needs 42% coverage.'});
 const reader=sourceReader({allowed:()=>permission,clock:()=>now,storage:()=>({getItem:()=>null}),
  paint:view=>views.push(view),lookup:async body=>{calls.push(body);return {references:refs};}});
 reader.handle('search my notes for gold');
 await new Promise(resolve=>setImmediate(resolve));
 const ask=q=>{assert.equal(reader.handle(q),true,q);return views.at(-1);};
 ask('quiz me');
 return {ask,calls,views,expire:()=>now+=300001,deny:()=>permission=false};
}
test('concept hints conceal the source and an assisted success can be retried independently',async()=>{
 const {ask,calls}=await fixture();
 const clue=ask('concept hint');
 assert.match(clue.status,/percentage/);
 assert.doesNotMatch(JSON.stringify(clue),/Gold\.pdf|15%/);
 ask('answer 15%');
 assert.match(ask('next').status,/correct after help/);
 assert.match(ask('retry assisted').rows[0].quote,/____/);
 ask('answer 15%');
 assert.doesNotMatch(ask('next').status,/retry assisted/);
 assert.equal(calls.length,1);
});
test('review uses original evidence without copying answers into status or guessing intent',async()=>{
 const {ask,calls}=await fixture();
 ask('skip');
 ask('repeat missed');
 ask('skip');
 const evidence=ask('show missed answers');
 assert.equal(evidence.rows[0].file,'Gold.pdf');
 assert.match(evidence.rows[0].quote,/15%/);
 assert.match(evidence.status,/missed 2 times/);
 assert.doesNotMatch(evidence.status,/Gold\.pdf|15%/);
 assert.match(ask('restart quiz').rows[0].quote,/____/);
 assert.equal(calls.length,1);
});
test('assisted and missed review queues survive practice in either order',async()=>{
 const {ask}=await fixture(true);
 ask('reveal');ask('correct');ask('next');ask('skip');
 const missed=ask('show missed answers').rows[0];
 ask('retry assisted');ask('reveal');ask('correct');ask('next');
 assert.equal(ask('show missed answers').rows[0].file,missed.file);
 ask('repeat missed');ask('skip');
 assert.match(ask('retry assisted').status,/Question 1 of 1/);
});
test('expired and denied evidence controls cannot expose missed answers',async()=>{
 for(const revoke of ['expire','deny']){
  const f=await fixture();
  const show=f.ask('skip').controls.find(c=>c.label==='Review evidence');
  const start=f.views.length;
  f[revoke]();show.run();
  assert.doesNotMatch(JSON.stringify(f.views.slice(start)),/Gold\.pdf|15%/);
 }
});
