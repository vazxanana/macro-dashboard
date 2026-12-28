import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
async function session(t){
 const chart={market:'xau',frame:'1h',layout:1,activeChart:1,ready:true};
 let now=1000;
 const a=await talk35(false,{speechChart:()=>chart,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 t.after(()=>a.live.dispose());
 return {...a,chart,advance:ms=>now+=ms};
}
for(const [spoken,request] of [
 ['compare reports won and too','compare reports 1 and 2'],
 ['what changed between reports tree and fore','compare reports 3 and 4'],
 ['open completed comparison ate','open completed comparison 8'],
 ['check comparison watch for','check comparison watch 4'],
 ['resume zone review to','resume zone review 2'],
 ['open my saved zone review won','open zone review 1'],
 ['check zone review tree','check zone review 3'],
 ['update zone review fore','update zone review 4']
])test('clarify '+spoken,async t=>{
 const a=await session(t);assert.match(await a.voice(spoken),new RegExp('Should I '+request,'i'));
 assert.deepEqual(a.asked,[]);await a.voice('yes');assert.deepEqual(a.asked,[request]);
});
test('fill both gaps one at a time and confirm only the corrected pair',async t=>{
 const a=await session(t);
 assert.match(await a.voice('compare reports [inaudible] and [unclear]'),/first report number/);
 assert.match(await a.voice('two'),/second report number/);
 assert.match(await a.voice('four'),/compare reports 2 and 4/);
 assert.match(await a.voice('second report should be six'),/2 and 6/);
 assert.match(await a.voice('undo that'),/2 and 4/);assert.deepEqual(a.asked,[]);
 await a.voice('yes please');assert.deepEqual(a.asked,['compare reports 2 and 4']);
});
test('explain a homophone without borrowing alert-number learning',async t=>{
 const a=await session(t);
 await a.voice('compare reports one and tree');
 assert.match(await a.voice('what did you hear'),/tree.*3/);
 await a.voice('no');await a.voice('yes');assert.deepEqual(a.asked,[]);
 assert.match(await a.voice('the second one is five'),/1 and 5/);
 await a.voice('correct');assert.deepEqual(a.asked,['compare reports 1 and 5']);
});
test('duplicate numbers need a targeted correction',async t=>{
 const a=await session(t);
 assert.match(await a.voice('compare reports too and two'),/twice/);
 await a.voice('yes');await a.voice('four');assert.deepEqual(a.asked,[]);
 assert.match(await a.voice('first report four'),/4 and 2/);
 await a.voice('yes');assert.deepEqual(a.asked,['compare reports 4 and 2']);
});
test('wrong type or missing confirmation cannot dispatch a review',async t=>{
 const a=await session(t);
 assert.match(await a.voice('resume zone review [noise]'),/review number/);
 await a.voice('watch two');await a.voice('yes');assert.deepEqual(a.asked,[]);
 assert.match(await a.voice('review number three'),/resume zone review 3/);
 assert.match(await a.voice('cancel'),/Cancelled/);assert.deepEqual(a.asked,[]);
});
test('a second uncertain request supersedes the first',async t=>{
 const a=await session(t);await a.voice('check comparison watch won');
 assert.match(await a.voice('open completed comparison tree'),/comparison 3/);
 await a.voice('yes');assert.deepEqual(a.asked,['open completed comparison 3']);
});
for(const event of ['expiry','panel','frame','market','ready'])test('do not use an earlier correction after '+event,async t=>{
 const a=await session(t);await a.voice('resume zone review won');
 if(event==='expiry')a.advance(30000);
 else a.chart[event==='panel'?'activeChart':event]=event==='ready'?false:2;
 await a.voice('yes');assert.ok(!a.asked.includes('resume zone review 1'));
});
for(const verb of ['forget zone review','pause comparison watch','cancel comparison watch','approve drawing','mark alert'])test('missing number never repairs '+verb,async t=>{
 const a=await session(t);await a.voice(verb+' [unclear]');assert.deepEqual(a.asked,[]);
});
test('resolve a duplicate by picking a position, then giving its replacement',async t=>{
 const a=await session(t);await a.voice('compare reports too and two');
 assert.match(await a.voice('second'),/second report number/);
 assert.match(await a.voice('five'),/2 and 5/);
 await a.voice('yes');assert.deepEqual(a.asked,['compare reports 2 and 5']);
});
test('stale yes is consumed, while an unrelated full request after expiry is accepted',async t=>{
 const a=await session(t);await a.voice('open completed comparison won');a.advance(30000);
 assert.match(await a.voice('yes'),/report question expired/);assert.deepEqual(a.asked,[]);
 await a.voice('check comparison watch tree');a.advance(30000);
 await a.voice('show setup alerts');assert.deepEqual(a.asked,['show setup alerts']);
});
async function learning(t){
 const chart={market:'xau',frame:'1h',activeChart:1,layout:1};
 const status={ok:true};
 let now=10000;
 const a=await talk35(false,{speechChart:()=>chart,setup:w=>{w.Date=class extends Date{static now(){return now}}},
  receipt:q=>({ok:status.ok,text:'Result for '+q+'.'})});
 t.after(()=>a.live.dispose());
 async function correct(request='open completed comparison tree',edit='five',confirm='yes'){
  await a.voice(request);await a.voice(edit);return a.voice(confirm);
 }
 return {...a,correct,chart,status,advance:ms=>now+=ms};
}
const inspect='review report number corrections',tree='open completed comparison tree';
test('learn two successful explicit corrections, explain and ask before using them',async t=>{
 const a=await learning(t);await a.correct();
 assert.match(await a.voice(inspect),/heard once/);
 assert.match(await a.voice(tree),/comparison 3/);
 await a.voice('five');await a.voice('yes');
 assert.match(await a.voice(inspect),/report 5.*two corrections/);
 assert.match(await a.voice('compare reports two and tree'),/earlier corrections.*2 and 5/);
 assert.match(await a.voice('why that number'),/tree.*to 5 twice/);
 assert.equal(a.asked.length,2);
 await a.voice('yes');assert.equal(a.asked.at(-1),'compare reports 2 and 5');
});
test('review and watch suggestions remain independent from reports and alert numbers',async t=>{
 const a=await learning(t);
 for(let i=0;i<2;i++){
  await a.correct('open zone review tree','six');
  await a.correct('check comparison watch tree','seven');
 }
 assert.match(await a.voice('resume zone review tree'),/review 6/);
 assert.match(await a.voice('check comparison watch tree'),/watch 7/);
 assert.match(await a.voice(tree),/comparison 3/);
 await a.voice('cancel');assert.match(await a.voice('explain alert tree'),/alert three/);
});
for(const field of ['market','frame','activeChart','layout'])test('no transfer across '+field,async t=>{
 const a=await learning(t);await a.correct();await a.correct();
 const old=a.chart[field];a.chart[field]=typeof old==='number'?2:'other';
 assert.match(await a.voice(tree),/comparison 3/);await a.voice('cancel');
 a.chart[field]=old;assert.match(await a.voice(tree),/comparison 5/);
});
test('failed lookups, cancellation and undo never teach a correction',async t=>{
 const a=await learning(t);a.status.ok=false;await a.correct();a.status.ok=true;
 await a.correct(tree,'five','cancel');await a.correct(tree,'five','undo');await a.voice('yes');
 assert.match(await a.voice(inspect),/No report number corrections/);
});
test('same sound in two different positions has no reliable mapping',async t=>{
 const a=await learning(t);
 await a.correct('compare reports tree and tree','first report five');
 assert.match(await a.voice(inspect),/No report number corrections/);
});
test('one conflicting correction retires an old guess, two establish a new suggestion',async t=>{
 const a=await learning(t);await a.correct();await a.correct();await a.correct(tree,'six');
 assert.match(await a.voice(tree),/comparison 3/);await a.voice('six');await a.voice('yes');
 assert.match(await a.voice(tree),/comparison 6/);
 await a.voice('three');await a.voice('yes');assert.match(await a.voice(inspect),/No report number corrections/);
});
test('reject a learned duplicate then let the user override it',async t=>{
 const a=await learning(t);await a.correct();await a.correct();
 assert.match(await a.voice('compare reports five and tree'),/twice/);await a.voice('yes');assert.equal(a.asked.length,2);
 await a.voice('second report four');await a.voice('yes');assert.equal(a.asked.at(-1),'compare reports 5 and 4');
});
test('forget one type on this chart or clear all report lessons',async t=>{
 const a=await learning(t);await a.correct();await a.correct('open zone review tree','six');
 assert.match(await a.voice('forget report number correction for tree'),/forgot/);
 const listing=await a.voice(inspect);assert.match(listing,/review 6/);assert.doesNotMatch(listing,/report 5/);
 await a.voice('forget report number corrections');assert.match(await a.voice(inspect),/No report number corrections/);
});
test('stop learning cancels an open question and restart begins empty',async t=>{
 const a=await learning(t);await a.correct();await a.correct();await a.voice(tree);
 assert.match(await a.voice('stop learning report numbers'),/stopped learning/);
 await a.correct();assert.match(await a.voice(inspect),/learning is off/);
 await a.voice('start learning report numbers');assert.match(await a.voice(inspect),/No report number corrections/);
});
test('never reuse a suggestion that expires while awaiting confirmation',async t=>{
 const a=await learning(t);await a.correct();await a.correct();a.advance(599000);
 assert.match(await a.voice(tree),/comparison 5/);a.advance(1001);
 assert.match(await a.voice('yes'),/correction expired/);assert.equal(a.asked.length,2);
 assert.match(await a.voice(tree),/comparison 3/);
});
test('accepting a suggestion does not extend its lifetime',async t=>{
 const a=await learning(t);await a.correct();await a.correct();a.advance(590000);
 await a.voice(tree);await a.voice('yes');a.advance(11000);assert.match(await a.voice(tree),/comparison 3/);
});
test('ending the call removes corrections',async t=>{
 const a=await learning(t);await a.correct();await a.correct();a.live.end();await a.start();
 assert.match(await a.voice(tree),/comparison 3/);
});
const save='save report number correction for tree',confirm='confirm report correction',savedList='review saved report number corrections';
const panel=JSON.stringify(['xau','1h',1,1]);
const memoryRow=(n=5,kind='report',time=10000)=>[panel,kind,'tree',n,time];
function disk(rows=[]){
 return {raw:JSON.stringify(rows),writes:0,now:10000};
}
async function deviceSession(t,d){
 const chart={market:'xau',frame:'1h',layout:1,activeChart:1};
 const a=await talk35(false,{speechChart:()=>chart,setup:w=>{w.Date=class extends Date{static now(){return d.now}}},
  receipt:q=>({ok:true,text:'Success for '+q+'.'}),reportMemory:raw=>{
   if(d.blocked)throw Error();
   if(raw!==undefined){d.writes++;if(!d.readonly)d.raw=raw??'[]'}
   return d.raw;
  }});
 t.after(()=>a.live.dispose());
 async function train(value='five',request=tree){
  for(let i=0;i<2;i++){await a.voice(request);await a.voice(value);await a.voice('yes')}
 }
 return {...a,chart,train};
}
test('save by explicit review only and recall across calls with readback',async t=>{
 const d=disk(),a=await deviceSession(t,d);
 await a.train();assert.equal(d.writes,0);
 assert.match(await a.voice(save),/tree.*report 5.*30 days/);assert.equal(d.writes,0);
 assert.match(await a.voice(confirm),/Saved for 30 days/);
 assert.deepEqual(JSON.parse(d.raw),[memoryRow()]);a.live.end();
 const b=await deviceSession(t,d);
 assert.match(await b.voice(savedList),/tree.*report 5.*30 days/);
 assert.match(await b.voice('compare reports one and tree'),/saved correction.*1 and 5/);
 assert.match(await b.voice('why'),/saved.*tree.*report 5/);
 assert.deepEqual(b.asked,[]);await b.voice('yes');assert.deepEqual(b.asked,['compare reports 1 and 5']);
 assert.equal(d.writes,1);
});
test('a single correction cannot be persisted',async t=>{
 const d=disk(),a=await deviceSession(t,d);
 await a.voice(tree);await a.voice('five');await a.voice('yes');
 assert.match(await a.voice(save),/two successful/);await a.voice(confirm);assert.equal(d.writes,0);
});
for(const event of ['cancel','yes','timeout','changed chart','another tab','storage blocked','read only','other question'])test('protect report save on '+event,async t=>{
 const d=disk(),a=await deviceSession(t,d);
 await a.train();await a.voice(save);
 if(event==='cancel')assert.match(await a.voice('cancel report correction'),/Cancelled/);
 if(event==='yes')await a.voice('yes');
 if(event==='timeout')d.now+=30000;
 if(event==='changed chart')a.chart.market='nas';
 if(event==='another tab')d.raw=JSON.stringify([memoryRow(6)]);
 if(event==='storage blocked')d.blocked=true;
 if(event==='read only')d.readonly=true;
 if(event==='other question')await a.voice('show setup alerts');
 const before=d.raw;
 assert.doesNotMatch(await a.voice(confirm),/Saved for 30 days/);
 assert.equal(d.raw,before);
});
test('review and watch corrections remain separate across calls and panels',async t=>{
 const d=disk(),a=await deviceSession(t,d);
 for(const [kind,request,value] of [['review','open zone review tree','four'],['watch','check comparison watch tree','six']]){
  await a.train(value,request);await a.voice('save '+kind+' number correction for tree');await a.voice(confirm);
 }
 a.live.end();const b=await deviceSession(t,d);
 assert.match(await b.voice('resume zone review tree'),/review 4/);
 assert.match(await b.voice('check comparison watch tree'),/watch 6/);
 assert.match(await b.voice(tree),/comparison 3/);await b.voice('cancel');
 b.chart.activeChart=2;
 assert.match(await b.voice(savedList),/No saved/);assert.match(await b.voice('check comparison watch tree'),/watch 3/);
});
test('a changed number is never used after a stale readback even at the same timestamp',async t=>{
 const d=disk([memoryRow()]),a=await deviceSession(t,d);await a.voice(tree);
 d.raw=JSON.stringify([memoryRow(7)]);
 assert.match(await a.voice('yes'),/changed or expired/);assert.deepEqual(a.asked,[]);
});
test('expired device rows are pruned without refreshing on reuse',async t=>{
 const d=disk([memoryRow()]),a=await deviceSession(t,d);
 d.now+=29*86400000;assert.match(await a.voice(savedList),/1 day left/);await a.voice(tree);await a.voice('yes');
 assert.equal(d.writes,0);d.now+=86400000;assert.match(await a.voice(tree),/comparison 3/);assert.equal(d.raw,'[]');
});
test('replacement requires new evidence and discloses the old value',async t=>{
 const d=disk([memoryRow()]),a=await deviceSession(t,d);
 await a.train('seven');assert.match(await a.voice(save),/report 7 instead of 5/);await a.voice(confirm);
 assert.deepEqual(JSON.parse(d.raw),[memoryRow(7)]);assert.match(await a.voice(save),/already saved/);
});
test('stop learning suspends saved suggestions for this call while preserving device data',async t=>{
 const d=disk([memoryRow()]),a=await deviceSession(t,d);
 await a.voice('stop learning report numbers');assert.match(await a.voice(tree),/comparison 3/);
 await a.voice('start learning report numbers');assert.match(await a.voice(tree),/comparison 5/);assert.equal(d.writes,0);
});
test('delete a single mapping or all saved mappings only after confirmation',async t=>{
 const d=disk([memoryRow(),memoryRow(6,'review')]),a=await deviceSession(t,d);
 assert.match(await a.voice('forget saved report number correction for tree'),/Remove.*tree.*5/);assert.equal(d.writes,0);
 await a.voice(confirm);assert.deepEqual(JSON.parse(d.raw),[memoryRow(6,'review')]);
 assert.match(await a.voice('forget all saved report number corrections'),/all 1 .*across charts/);await a.voice(confirm);
 assert.equal(d.raw,'[]');
});
for(const rows of [[memoryRow(-1)],[memoryRow(),memoryRow()],[memoryRow(5,'other')],[memoryRow(6,'report',20000)]])
 test('malformed device correction unavailable '+JSON.stringify(rows),async t=>{
 const d=disk(rows),a=await deviceSession(t,d);
 assert.match(await a.voice(tree),/comparison 3/);assert.match(await a.voice(savedList),/unavailable/);
 assert.equal(d.writes,0);
});
test('explicit confirmed erase can recover corrupt storage without reading any contents aloud',async t=>{
 const d=disk(),a=await deviceSession(t,d);d.raw='private damaged contents';
 const prompt=await a.voice('forget all saved report number corrections');
 assert.match(prompt,/cannot read/);assert.doesNotMatch(prompt,/private damaged/);
 assert.equal(d.writes,0);assert.match(await a.voice(confirm),/Removed the unreadable/);assert.equal(d.raw,'[]');
});
test('never erase a repaired store from a stale corruption prompt',async t=>{
 const d=disk(),a=await deviceSession(t,d);d.raw='invalid';
 await a.voice('forget all saved report number corrections');d.raw=JSON.stringify([memoryRow()]);
 assert.match(await a.voice(confirm),/Nothing erased/);assert.equal(d.writes,0);
});
test('correction to the default suspends the saved override without editing device data',async t=>{
 const d=disk([memoryRow()]),a=await deviceSession(t,d);
 await a.voice(tree);await a.voice('three');await a.voice('yes');
 assert.match(await a.voice(tree),/comparison 3/);assert.equal(d.writes,0);
});
test('storage limit never overwrites another chart',async t=>{
 const d=disk(Array.from({length:32},(_,i)=>[JSON.stringify(['chart'+i,'1h',1,1]),'report','tree',5,10000]));
 const a=await deviceSession(t,d);await a.train();assert.match(await a.voice(save),/32 saved/);
 await a.voice(confirm);assert.equal(d.writes,0);
});
async function repeatPair(a){
 let response;
 for(let i=0;i<2;i++){
  await a.voice('compare reports won and too');
  await a.voice('first report four');await a.voice('second report five');
  response=await a.voice('yes');
 }
 return response;
}
test('suggest only after the second successful correction, after the answer and without writing',async t=>{
 const d=disk(),a=await deviceSession(t,d);
 for(let i=1;i<=2;i++){
  await a.voice(tree);await a.voice('five');const r=await a.voice('yes');
  if(i===1)assert.doesNotMatch(r,/future calls/);
  else assert.match(r,/Success.*corrected that twice.*tree.*report 5.*30 days/);
 }
 assert.equal(d.writes,0);
 assert.match(await a.voice('yes'),/save that for future calls/i);
 assert.equal(d.writes,0);
 assert.match(await a.voice('save that for future calls'),/confirm report correction/);
 assert.equal(d.writes,0);await a.voice(confirm);assert.deepEqual(JSON.parse(d.raw),[memoryRow()]);
});
for(const [choice,expected] of [['the first one',[['won',4]]],['the second one',[['too',5]]],['both',[['won',4],['too',5]]]])
 test('select '+choice+' from a double suggestion and save in one write',async t=>{
 const d=disk(),a=await deviceSession(t,d);assert.match(await repeatPair(a),/won.*report 4.*too.*report 5/);
 assert.match(await a.voice('save '+choice+' for future calls'),/confirm report correction/);
 assert.equal(d.writes,0);assert.match(await a.voice(confirm),/Saved/);
 assert.equal(d.writes,1);assert.deepEqual(JSON.parse(d.raw).map(r=>r.slice(2,4)),expected);
});
test('explain or repeat a suggestion without a write or extended deadline',async t=>{
 const d=disk(),a=await deviceSession(t,d);await a.train();
 d.now+=20000;assert.match(await a.voice('why are you suggesting that'),/confirmed.*twice/);
 assert.match(await a.voice('repeat the offer'),/tree.*report 5/);
 await a.voice('save that for future calls');d.now+=10000;
 assert.match(await a.voice(confirm),/expired/);assert.equal(d.writes,0);
});
test('declining does not erase learning and explicit recall can recover a proposal',async t=>{
 const d=disk(),a=await deviceSession(t,d);await a.train();
 assert.match(await a.voice('just this call'),/Nothing saved/);
 assert.match(await a.voice('which report corrections can I save'),/tree.*report 5/);
 assert.equal(d.writes,0);
});
test('suppress proactive suggestions separately from learning',async t=>{
 const d=disk(),a=await deviceSession(t,d);
 assert.match(await a.voice('stop suggesting report saves'),/won’t suggest/);
 await a.train();assert.doesNotMatch(a.spoken.join(' '),/future calls/);
 assert.match(await a.voice('which report corrections can I save'),/tree.*report 5/);
 await a.voice('start suggesting report saves');await a.train('six','check comparison watch tree');
 assert.match(a.spoken.join(' '),/watch 6.*future calls/);
});
test('an ambiguous selection cannot save two corrections',async t=>{
 const d=disk(),a=await deviceSession(t,d);await repeatPair(a);
 assert.match(await a.voice('save that for future calls'),/Choose the first, second or both/);
 await a.voice(confirm);assert.equal(d.writes,0);
});
for(const reason of ['panel','changed storage','expired','unrelated','cancel'])test('stale suggestion fails safely after '+reason,async t=>{
 const d=disk(),a=await deviceSession(t,d);await repeatPair(a);
 if(reason==='panel')a.chart.activeChart=2;
 if(reason==='expired')d.now+=30000;
 if(reason==='unrelated')await a.voice('show setup alerts');
 if(reason==='changed storage')d.raw=JSON.stringify([memoryRow(7)]);
 await a.voice('save both for future calls');
 if(reason==='cancel')await a.voice('cancel report correction');
 await a.voice(confirm);assert.equal(d.writes,0);
});
test('manual offers show an old value and skip already saved mappings',async t=>{
 const d=disk([memoryRow(6)]),a=await deviceSession(t,d);await a.train();
 assert.match(a.spoken.join(' '),/report 5 instead of 6/);
 await a.voice('save that for future calls');await a.voice(confirm);
 assert.match(await a.voice('which report corrections can I save'),/No verified unsaved/);
});
