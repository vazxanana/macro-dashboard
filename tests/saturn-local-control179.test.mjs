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
test('restore two settings at the end while preserving temporary actions and undo as a unit',async()=>{
 const {ask,screen}=fixture();
 await ask('preview controls: hide volume then select panel two then sync crosshair');
 const trial=await ask('what if we restore volume and the selected panel to their original settings');
 assert.match(trial.text,/volume — off → on.*Selected panel — 2 → 1.*previous preview is still selected/s);
 assert.match((await ask('show final screen')).text,/Selected panel 2/);
 const edit=await ask('restore volume and the selected panel to their original settings');
 assert.match(edit.text,/4\. Show volume.*5\. Select panel 1/s);
 assert.match((await ask('show final screen')).text,/Selected panel 1.*volume — on → off at step 1 → on at step 4.*crosshair — off → on/s);
 await ask('undo preview edit');
 assert.match((await ask('show final screen')).text,/Selected panel 2/);
 assert.equal(screen.act,0);
});
test('restore prior percentage or logarithmic pricing and sync with a warning',async()=>{
 const {ask}=fixture();
 await ask('preview controls: enable log scale then sync crosshair then enable percent scale');
 const trial=await ask('restore price scale and crosshair sync to before step two?');
 assert.match(trial.text,/Price scale — percentage → log.*Sync the crosshair — on → off.*does not reverse.*previous preview is still selected/s);
 const edit=await ask('restore the price scale to after step one');
 assert.match(edit.text,/4\. Enable logarithmic/);
 assert.match((await ask('restore price scale to after step one')).text,/already end/);
});
test('retain the plan if one target is unavailable, unknown or exceeds capacity',async()=>{
 const {ask,screen}=fixture();
 screen.act=1;
 await ask('preview controls: hide volume then show one chart');
 assert.match((await ask('restore volume and the selected panel to original')).text,/unavailable in the final layout/);
 assert.doesNotMatch((await ask('show final screen')).text,/Show volume/);
 await ask('preview controls: hide volume then show session shading');
 assert.match((await ask('restore volume and session shading to original')).text,/Cannot verify/);
 await ask('preview controls: hide volume then select panel one then zoom in then zoom out then show watermark');
 assert.match((await ask('restore volume and active panel to original')).text,/only 1 fit/);
});
test('queued restorations respect screen changes and blocked steps',async()=>{
 const {ask,queue,screen}=fixture();
 await ask('preview controls: show one chart then select panel two');
 assert.match((await ask('restore volume to original')).text,/blocked step 2/);
 await ask('preview controls: hide volume then zoom in');
 const queued=queue('restore volume to its original setting');
 screen.vol=false;
 assert.equal((await queued.run()).ok,false);
});
