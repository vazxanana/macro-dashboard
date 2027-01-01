import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
 const screen={k:'xau',tf:'1h',n:2,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,wm:true,replay:null,type:'candles',log:false,pct:false};
 const fail=()=>assert.fail('Visibility reviews must not operate the chart');
 const env={previewScope:{},page:{hands:{state:()=>screen,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
 const queue=q=>{const t=C.turn(q,env);assert.deepEqual(t.actions,[]);return t;};
 return {queue,ask:q=>queue(q).run(),screen};
}
const draft='preview controls: hide volume then select panel two then show volume then hide watermark';
test('follow global choices across panel selection without reading phantom per-panel state',async()=>{
 const {ask,screen}=fixture();
 assert.match((await ask(draft)).text,/Shared across panels/);
 assert.match((await ask('trace volume in the preview')).text,/step 1 hidden on panel 1.*step 3 visible on panel 2.*starting value/);
 const conflicts=await ask('which steps conflict?');
 assert.match(conflicts.text,/Later steps override/);
 assert.doesNotMatch(conflicts.text,/watermark/);
 assert.equal(screen.vol,true);
 assert.equal(screen.act,0);
});
test('preview consolidation, keep just the first choice, then undo',async()=>{
 const {ask}=fixture();await ask(draft);
 assert.match((await ask('what if we keep the first choice for volume')).text,/Omitted steps 3.*previous preview is still selected/s);
 assert.match((await ask('show visibility conflicts')).text,/step 3 visible/);
 assert.match((await ask('keep only the first setting for volume')).text,/Omitted steps 3/);
 assert.match((await ask('show visibility changes')).text,/Final across panels — hidden.*watermark/s);
 await ask('undo preview edit');
 assert.match((await ask('show visibility conflicts')).text,/step 3 visible/);
});
test('restore every shared setting together and preserve the panel action',async()=>{
 const {ask}=fixture();await ask(draft);
 assert.match((await ask('use the original value for all shared switches')).text,/Updated steps 4.*Omitted steps 1.*Select panel 2/s);
 assert.match((await ask('show shared switches')).text,/volume.*Final across panels — visible.*watermark.*Final across panels — visible/s);
});
test('decline stale edits and limit explanations to reached switches',async()=>{
 const {ask,queue,screen}=fixture();await ask(draft);
 const old=queue('keep last choice for volume');
 screen.act=1;
 assert.equal((await old.run()).ok,false);
 await ask('preview controls: hide volume then show one chart then select panel two then show volume');
 assert.doesNotMatch((await ask('show visibility changes')).text,/step 4 visible/);
 assert.equal((await ask('keep the last setting for volume')).ok,false);
});
