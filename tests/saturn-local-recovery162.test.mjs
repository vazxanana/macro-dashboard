import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';

function failure(request='split the chart, add EMA 20, EMA(50) and RSI14 then draw supply'){
 let now=1000;
 const talk=S.create({desk,now:()=>now});
 talk.hear();talk.did(request,'do');talk.outcome(false,'No confirmation.');
 return {ask(q){
   talk.hear();
   const reply=talk.rewrite(q,'');
   assert.equal(reply?.ask,undefined,q);
   return reply?.text||'';
 },advance(t){now+=t;}};
}

test('separate same-family periods and surface duplicate and hidden copies before a missing one',()=>{
 const {ask}=failure();
 assert.match(ask('start indicator checklist'),/EMA 20.*EMA 50.*RSI 14/s);
 assert.match(ask('EMA is present'),/Which period/);
 assert.match(ask('EMA 20 is missing but study two is hidden and RSI is duplicated'),/missing.*hidden.*duplicated/s);
 assert.match(ask('which study should I check first?'),/panel first/);
 ask('layout is present');
 assert.match(ask('which study should I check next?'),/RSI 14.*Compare the copies/);
 ask('RSI is present');
 assert.match(ask('which study needs attention?'),/EMA 50.*Check visibility/);
 assert.match(ask('first missing study'),/EMA 20.*hidden studies/);
 assert.match(ask('retry only the missing indicators'),/Nothing was repeated/);
});
test('questions, invalid lists and repeated references preserve earlier reports and undo history',()=>{
 const {ask}=failure();
 ask('start study checklist');
 ask('study one is present and study two is missing');
 assert.match(ask('study one is missing?'),/Preview only.*unchanged/);
 assert.match(ask('study one is missing and EMA20 is hidden'),/twice/);
 assert.match(ask('study one is hidden and study five is missing'),/No study reports changed/);
 assert.match(ask('show study observations'),/EMA 20 — present.*EMA 50 — missing/s);
 assert.match(ask('undo study report'),/EMA 20 — unchecked.*EMA 50 — unchecked/s);
 assert.match(ask('redo study report'),/EMA 20 — present.*EMA 50 — missing/s);
 ask('undo study report');
 ask('RSI is wrong period');
 assert.match(ask('redo study report'),/No study report/);
});
test('an individual report cannot confirm execution or overwrite the family check',()=>{
 const {ask}=failure();
 ask('start checklist');
 ask('indicators are present');
 ask('check indicators separately');
 assert.match(ask('study one is missing'),/differ from your overall/);
 assert.match(ask('show my check results'),/Present — indicators/);
 ask('start a recheck');
 ask('EMA 20 is hidden');
 assert.match(ask('compare study rounds'),/EMA 20 — missing → hidden/);
 ask('cancel recheck');
 assert.match(ask('show study observations'),/EMA 20 — missing/);
});
test('selection follows explicit name, time limit is absolute and a private note cannot seed recovery',()=>{
 const {ask,advance}=failure('add EMA 20 and RSI 14');
 ask('start indicator checklist');
 ask('inspect RSI');
 ask('that study is hidden');
 assert.match(ask('previous unchecked study'),/EMA 20/);
 advance(120000);
 assert.match(ask('show my study observations'),/expired/);
 assert.match(ask('retry'),/expired/);
 assert.doesNotMatch(failure('remember my private EMA 20 and RSI 14 notes').ask('start indicator checklist'),/EMA 20|RSI 14/);
});
