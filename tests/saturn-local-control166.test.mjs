import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

async function fixture(initial='zoom in then zoom out'){
 const screen={k:'xau',tf:'1h',n:1,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,replay:null,type:'candles',log:false,pct:false};
 const fail=()=>assert.fail('Preview must not touch a chart control');
 const env={previewScope:{},page:{hands:{state:()=>screen,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
 const queue=q=>{const task=C.turn(q,env);assert.deepEqual(task.actions,[]);return task;};
 const ask=async q=>(await queue(q).run()).text;
 await ask('preview controls: '+initial);
 return {screen,queue,ask};
}
test('insert necessary layout before a blocked panel and preserve original numbering',async()=>{
 const {ask}=await fixture('select panel two then zoom in');
 assert.match(await ask('insert show two charts before step one and show final panel'),/Arrange 2 panels.*Select panel 2.*panel 2 of 2/s);
 assert.match(await ask('compare previews'),/Added step 1/);
 assert.match(await ask('undo preview edit'),/Blocked/);
 assert.match(await ask('redo preview edit'),/Arrange 2 panels/);
});
test('trial and question edits do not alter the selected preview',async()=>{
 const {ask}=await fixture();
 assert.match(await ask('what if we add show two charts then select panel two to the preview'),/Select panel 2.*previous preview/s);
 assert.match(await ask('replace steps one through two with zoom out a lot？'),/250%.*previous preview/s);
 assert.doesNotMatch(await ask('repeat the preview'),/Select panel 2|250%/);
});
test('copy a sequence with independent IDs and replace only the copy',async()=>{
 const {ask}=await fixture();
 assert.match(await ask('copy steps one through two after step two'),/3\. Zoom in.*4\. Zoom out/s);
 assert.match(await ask('replace steps three through four with zoom in a little'),/1\. Zoom in.*2\. Zoom out.*3\. Zoom in.*80%/s);
 assert.match(await ask('insert zoom out after that step'),/4\. Zoom out/);
 assert.doesNotMatch(await ask('restore the original preview'),/3\. Zoom/);
});
test('invalid, overlong and stale insertions retain the latest selection',async()=>{
 const {ask,queue}=await fixture();
 const stale=queue('prepend show two charts to the preview');
 await ask('append zoom out to the preview');
 assert.match((await stale.run()).text,/review changed/);
 assert.match(await ask('insert zoom in before step nine'),/anchor/);
 assert.match(await ask('add zoom in then zoom out then zoom in then zoom out to the preview'),/exceed six/);
 assert.match(await ask('repeat the preview'),/3\. Zoom out/);
});
