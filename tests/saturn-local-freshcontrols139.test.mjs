import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
 const screen={k:'xau',tf:'1h',n:1,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,replay:null};
 const fail=()=>assert.fail('a control review cannot operate the screen');
 const env={previewScope:{},page:{hands:{state:()=>screen,zoom:fail,layout:fail,scroll:fail},pet:{do:fail}},go:fail};
 const queue=q=>{const task=C.turn(q,env);assert.deepEqual(task.actions,[]);return task;};
 return {screen,env,queue,ask:q=>queue(q).run()};
}
const preview='preview controls: zoom in then hide volume then zoom out';
const pause='pause controls review',resume='resume controls review',fresh='preview those controls again';
const inspect='what changed since the controls preview?';

test('a short screen comparison belongs to the resumed controls review only',async()=>{
 const {screen,env,ask}=fixture();
 assert.equal(C.turn('what changed since then?',env),null);
 await ask(preview);
 await ask(pause);
 const token=C.pausedReview(env).token;
 assert.match((await ask(inspect)).text,/settings still match/);
 assert.equal(C.pausedReview(env).token,token);
 await ask(resume);
 screen.syn.cross=true;
 screen.vol=false;
 const result=await ask('what changed since then?');
 assert.equal(result.ok,false);
 assert.match(result.text,/Sync the crosshair — off → on.*Display volume — on → off/);
 assert.match((await ask(fresh)).text,/No change needed for volume/);
});
test('fresh simulation retains the edited subset without restoring omitted actions or history',async()=>{
 const {screen,ask}=fixture();
 await ask(preview);
 await ask('omit step one');
 await ask('swap steps one and two');
 await ask(pause);
 screen.bars=0;
 screen.fromTime=150;
 const change=await ask(resume);
 assert.match(change.text,/Loaded bars — 220 → 0.*time window shifted.*preview those controls again/);
 const report=await ask(fresh);
 assert.match(report.text,/1\. Blocked.*needs loaded candles/);
 assert.doesNotMatch(report.text,/Zoom in/);
 assert.equal((await ask('undo preview edit')).ok,false);
});
test('describe replay movement, speed, chart style and scaling without changing playback',async()=>{
 const {screen,ask}=fixture();
 screen.replay={at:25,end:100,playing:false,speed:1};
 await ask(preview);
 await ask(pause);
 screen.replay={at:28,end:101,playing:true,speed:5};
 screen.type='renko';
 screen.log=true;
 const report=await ask(resume);
 assert.match(report.text,/chart style changed.*price scale changed.*cursor — 25 → 28.*limit — 100 → 101.*playback — off → on.*speed — 1 → 5/);
 assert.deepEqual(screen.replay,{at:28,end:101,playing:true,speed:5});
});
test('another target requires a new request and never exposes old controls or arbitrary strings',async()=>{
 const {screen,ask}=fixture();
 await ask(preview);await ask(pause);
 Object.assign(screen,{k:'private label',tf:'15m',n:2,act:1});
 const answer=await ask(resume);
 assert.match(answer.text,/market changed.*Timeframe — 1h → 15m.*Panel count — 1 → 2.*Active panel — 1 → 2/);
 assert.doesNotMatch(answer.text,/private label|Hide volume|preview those controls again/);
 assert.equal((await ask(fresh)).ok,false);
});
test('a second change, expiry or superseding message prevents a stale reprojection',async t=>{
 let now=Date.UTC(2026,4,4,14);
 t.mock.method(Date,'now',()=>now);
 for(const cause of ['screen','clock','request']){
  const {screen,ask,queue}=fixture();
  await ask(preview);await ask(pause);
  screen.bars++;
  await ask(resume);
  const pending=queue(fresh);
  if(cause==='screen')screen.bars++;
  if(cause==='clock')now+=120000;
  if(cause==='request')await ask('preview controls: zoom out');
  const reply=await pending.run();
  assert.equal(reply.ok,false);
  assert.doesNotMatch(reply.text,/Hide volume/);
 }
});
test('a refreshed simulation inherits the original review clock',async t=>{
 let now=Date.UTC(2026,4,4,14);
 t.mock.method(Date,'now',()=>now);
 const {screen,ask}=fixture();
 await ask(preview);await ask(pause);
 now+=119000;
 screen.vol=false;
 await ask(resume);
 assert.equal((await ask(fresh)).ok,true);
 now+=1000;
 assert.match((await ask('repeat the preview')).text,/two-minute review window/);
});
test('explain day rollover and replaced chart connections separately',async t=>{
 let now=Date.UTC(2026,4,4,23,59,59);
 t.mock.method(Date,'now',()=>now);
 const {env,ask}=fixture();
 await ask('preview controls: go to 2025-12-01');await ask(pause);
 now+=1000;
 assert.match((await ask(resume)).text,/UTC date changed/);
 await ask(preview);await ask(pause);
 env.page.hands={...env.page.hands};
 assert.match((await ask(resume)).text,/chart connection changed/);
});
