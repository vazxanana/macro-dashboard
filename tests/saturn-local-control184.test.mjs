import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
 const screen={k:'xau',tf:'1h',n:2,act:0,bars:200,vol:true,syn:{cross:false}};
 const fail=()=>assert.fail('An incomplete preview must not run controls');
 const env={previewScope:{},page:{hands:{state:()=>screen,layout:fail,zoom:fail,sync:fail},pet:{do:fail}},go:fail};
 const queue=q=>{const turn=C.turn(q,env);assert.deepEqual(turn?.actions,[],q);return turn;};
 return {screen,env,queue,ask:q=>queue(q).run()};
}
test('collect one answer per missing control in order and remain read-only',async()=>{
 const {ask,screen,env}=fixture();
 const start=await ask('preview controls: split the screen into then select panel then zoom then sync then hide volume');
 assert.match(start.text,/step 1 of 5.*How many panels/);
 assert.equal(C.ownsStepReply('three',env.previewScope,start.text),true);
 assert.equal(C.ownsStepReply('three',env.previewScope,'Different question'),false);
 assert.match((await ask('three')).text,/step 2 of 5.*Which panel/);
 assert.match((await ask('panel three')).text,/step 3 of 5.*Zoom in or out/);
 assert.match((await ask('out')).text,/step 4 of 5.*What should sync/);
 assert.match((await ask('crosshair')).text,/Arrange 3 panels.*Select panel 3.*Zoom out.*Sync the crosshair.*Hide volume/s);
 assert.match((await ask('repeat the preview')).text,/Select panel 3/);
 assert.equal(screen.vol,true);
 assert.equal(screen.n,2);
});
test('a question previews a possible blocker without filling the gap',async()=>{
 const {ask}=fixture();
 await ask('preview controls: select panel then zoom in');
 assert.match((await ask('panel three?')).text,/Blocked.*layout has 2.*kept the original draft/s);
 assert.match((await ask('panel 9')).text,/Choose one to four/);
 assert.match((await ask('repeat the question')).text,/Which panel/);
 assert.match((await ask('two')).text,/Select panel 2.*Zoom in/s);
});
test('projected blockers retain normal explanations and skipped steps',async()=>{
 const {ask}=fixture();
 await ask('preview controls: unsync then select panel four then zoom out');
 assert.match((await ask('market')).text,/Stop syncing the market.*Blocked.*Later steps would not run/s);
 assert.match((await ask('why is it blocked?')).text,/layout has 2/);
});
test('a queued answer cannot overwrite another answer or a changed screen',async()=>{
 const {queue,ask,screen}=fixture();
 await ask('preview controls: select panel then zoom');
 const stale=queue('one');
 await ask('two');
 assert.equal((await stale.run()).ok,false);
 const next=queue('out');
 screen.k='nas100';
 assert.equal((await next.run()).ok,false);
});
test('reject sensitive actions, cancellation, unrelated turns and overlong lists',async()=>{
 const {ask,env}=fixture();
 assert.equal(C.parse('select panel then zoom in'),null);
 assert.match((await ask('preview controls: select panel then open trade ticket')).text,/broker controls/);
 assert.match((await ask('preview controls: zoom then zoom then zoom then zoom then zoom then zoom then zoom')).text,/six chart controls/);
 await ask('preview controls: zoom');
 assert.match((await ask('cancel preview?')).text,/would discard/);
 assert.match((await ask('cancel preview')).text,/discarded/);
 assert.equal(C.turn('out',env),null);
 await ask('preview controls: select panel');
 C.turn('tell me a story',env);
 assert.equal(C.turn('two',env),null);
});
test('review earlier answers and change only previously unanswered controls',async()=>{
 const {ask}=fixture();
 await ask('preview controls: select panel then hide volume then zoom');
 await ask('one');
 assert.match((await ask('show my draft')).text,/1\. select panel 1 \(answered\).*2\. hide volume.*3\. Waiting for zoom/s);
 assert.match((await ask('change draft step two to show volume')).text,/previously answered/);
 assert.match((await ask('change draft step one to zoom in')).text,/same control/);
 assert.match((await ask('what if I change step one to two')).text,/would select panel 2.*kept the original draft/);
 assert.match((await ask('show draft')).text,/select panel 1/);
 await ask('change draft step one to panel two');
 assert.match((await ask('in')).text,/Select panel 2.*Hide volume.*Zoom in/s);
});
test('project alternatives up to the next unknown and identify layout blockers',async()=>{
 const {ask}=fixture();
 await ask('preview controls: split the screen into then select panel then zoom');
 assert.match((await ask('compare options for step two')).text,/answer step 1 first/);
 await ask('two');
 assert.match((await ask('compare alternatives')).text,/select panel 2.*Checked up to step 2.*select panel 3.*Blocked.*layout has 2/s);
 await ask('three');
 assert.match((await ask('compare options for step one')).text,/arrange 2 panels.*Blocked.*arrange 3 panels.*Checked up to step 2/s);
 assert.match((await ask('show draft')).text,/arrange 2 panels.*select panel 3/s);
});
test('undo and redo only change draft answers and a new answer clears redo',async()=>{
 const {ask}=fixture();
 await ask('preview controls: sync then zoom then select panel');
 await ask('timeframe');
 await ask('out');
 assert.match((await ask('undo draft answer?')).text,/would return to step 2.*Preview step 3/);
 assert.match((await ask('undo draft answer')).text,/Preview step 2/);
 assert.match((await ask('redo draft answer')).text,/Preview step 3/);
 await ask('clear draft step one');
 assert.match((await ask('show draft')).text,/Waiting for sync.*zoom out.*Waiting for panel/s);
 await ask('undo draft edit');
 await ask('change draft step two to in');
 assert.match((await ask('redo draft answer')).text,/No draft answer to redo/);
 assert.match((await ask('two')).text,/Sync the timeframe.*Zoom in.*Select panel 2/s);
});
test('a pending revision cannot replace a newer edit',async()=>{
 const {ask,queue}=fixture();
 await ask('preview controls: zoom then select panel');
 await ask('in');
 const old=queue('change draft step one to out');
 await ask('reset draft step one');
 assert.equal((await old.run()).ok,false);
 assert.match((await ask('show draft')).text,/Waiting for zoom/);
});
