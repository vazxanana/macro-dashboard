import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  const screen={k:'xau',tf:'1h',n:2,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,wm:true,replay:null,type:'candles',log:false,pct:false};
  const fail=()=>assert.fail('Inspecting checkpoints must not operate controls');
  const env={previewScope:{},page:{hands:{state:()=>screen,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
  const queue=q=>{const t=C.turn(q,env);assert.deepEqual(t.actions,[]);return t;};
  return {queue,ask:q=>queue(q).run(),screen};
}
test('restore the value immediately before the selected steps, undo both insertions together',async()=>{
 const {ask,screen}=fixture();
 await ask('preview controls: hide volume then zoom in then zoom out');
 const r=await ask('show volume only during steps two through three');
 assert.match(r.text,/1\. Hide volume.*2\. Show volume.*5\. Hide volume/s);
 await ask('undo preview edit');
 assert.match((await ask('show final screen')).text,/on → off at step 1/);
 await ask('redo preview edit');
 assert.match((await ask('show final screen')).text,/off at step 1 → on at step 2 → off at step 5/);
 assert.equal(screen.vol,true);
});
test('a sync and panel trial preserves the selected preview and reverses changes in reverse order',async()=>{
 const {ask}=fixture();
 await ask('preview controls: zoom in then zoom out');
 const r=await ask('what if we select panel two and sync crosshair during step one');
 assert.match(r.text,/Restoring sync.*Select panel 2.*Sync the crosshair.*Stop syncing the crosshair.*Select panel 1.*previous preview is still selected/s);
 assert.doesNotMatch((await ask('repeat the preview')).text,/Sync the crosshair/);
});
test('recover a mutually exclusive scale and refuse collisions without editing',async()=>{
 const {ask}=fixture();
 await ask('preview controls: enable percent scale then zoom in');
 assert.match((await ask('enable log scale during step one')).text,/Step 1 changes/);
 assert.match((await ask('enable log scale during step two')).text,/2\. Enable logarithmic.*4\. Enable percentage/s);
});
test('reject unknown, over-capacity and stale temporary edits',async()=>{
 const {ask,queue,screen}=fixture();
 await ask('preview controls: zoom in then zoom out then select panel two');
 assert.match((await ask('show session shading during step one')).text,/cannot verify/);
 assert.match((await ask('hide volume and watermark during step two')).text,/4 extra steps/);
 assert.match((await ask('select panel one during step three')).text,/Step 3 changes/);
 const t=queue('hide volume during step one');
 screen.vol=false;
 assert.equal((await t.run()).ok,false);
});
