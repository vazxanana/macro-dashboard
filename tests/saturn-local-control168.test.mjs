import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

async function fixture(controls='zoom in then select panel two then zoom in'){
 const screen={k:'xau',tf:'1h',n:2,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,replay:null,type:'candles',log:false,pct:false};
 const fail=()=>assert.fail('Clarification must not touch a chart control');
 const scope={},env={previewScope:scope,page:{hands:{state:()=>screen,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
 const queue=q=>{const task=C.turn(q,env);assert.deepEqual(task.actions,[]);return task;};
 const ask=async q=>(await queue(q).run()).text;
 await ask('preview controls: '+controls);
 const prompt=await ask('replace zoom in with zoom out');
 assert.match(prompt,/Which preview step/);
 return {screen,scope,queue,ask,prompt};
}
test('compare projected panel context, try a scoped change and keep the correction pending',async()=>{
 const {ask,scope,prompt}=await fixture();
 assert.equal(C.ownsStepReply('the one on panel two',scope,prompt),true);
 assert.match(await ask('compare correction options'),/Step 1 .*starts on panel 1.*Step 3 .*starts on panel 2/s);
 assert.match(await ask('what about the one on panel two?'),/1\. Zoom in.*3\. Zoom out.*previous preview/s);
 assert.match(await ask('the one on panel one'),/1\. Zoom out.*3\. Zoom in/s);
});
test('restrict changes to one panel or all except an explicitly selected step with a single undo',async()=>{
 const controls='zoom in then zoom in then select panel two then zoom in';
 const p=await fixture(controls);
 assert.match(await p.ask('both'),/exactly two/);
 assert.match(await p.ask('the one on panel one'),/Several steps fit/);
 assert.match(await p.ask('both matches on panel one'),/1\. Zoom out.*2\. Zoom out.*4\. Zoom in/s);
 assert.match(await p.ask('undo preview edit'),/1\. Zoom in.*2\. Zoom in.*4\. Zoom in/s);
 const f=await fixture(controls);
 assert.match(await f.ask('all except step three'),/outside this correction/);
 assert.match(await f.ask('all except step two'),/1\. Zoom out.*2\. Zoom in.*4\. Zoom out/s);
});
test('before and after refer to absolute step numbers, questions do not select',async()=>{
 const p=await fixture();
 assert.match(await p.ask('cancel the correction？'),/unchanged/);
 await p.ask('the second one？');
 assert.match(await p.ask('the first one after step two'),/1\. Zoom in.*3\. Zoom out/s);
 const f=await fixture();
 assert.match(await f.ask('the one before step two'),/1\. Zoom out.*3\. Zoom in/s);
});
test('never infer a skipped panel and refuse expired or stale answers',async()=>{
 const p=await fixture('zoom in then select panel three then zoom in');
 assert.match(await p.ask('the one on panel three'),/No matching step/);
 assert.match(await p.ask('compare correction options'),/Step 3 .*skipped.*starting panel unknown/s);
 const old=p.queue('all matches');
 p.screen.tf='5m';
 assert.match((await old.run()).text,/out of date/);
});
