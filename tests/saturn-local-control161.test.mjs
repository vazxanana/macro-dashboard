import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  let reads=0;
  const screen={k:'xau',tf:'1h',n:1,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,replay:null,type:'candles',log:false,pct:false};
  const fail=()=>assert.fail('Only a screen snapshot is permitted');
  const env={previewScope:{},page:{hands:{state:()=>{reads++;return screen;},layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
  const queue=q=>{const task=C.turn(q,env);assert.deepEqual(task.actions,[]);return task;};
  return {screen,env,queue,ask:q=>queue(q).run(),reads:()=>reads};
}
const initial='preview controls: show one chart then select panel two then zoom in';
const fix='change step one to three panels and step two to panel three';
test('repair dependent steps together from one snapshot with a single undo and redo',async()=>{
 const {ask,reads}=fixture();
 await ask(initial);
 const before=reads();
 assert.match((await ask(fix+' and show final panel')).text,/One revision.*Arrange 3 panels.*Select panel 3.*Zoom in.*panel 3 of 3/s);
 assert.equal(reads(),before+1);
 assert.match((await ask('undo preview edit')).text,/Arrange 1 panel.*Blocked/s);
 assert.match((await ask('redo preview edit')).text,/Arrange 3 panels.*Select panel 3/s);
});
test('resolve omissions and ordinal references against the same displayed positions',async()=>{
 const {ask}=fixture();
 await ask(initial);
 assert.match((await ask('skip step two and change the last step to zoom out')).text,/Omitted steps 2.*2\. Zoom out/s);
 assert.match((await ask('replace zoom out with zoom in and change step one to two charts')).text,/Arrange 2 panels.*Zoom in/s);
 await ask('undo preview edit');
 assert.match((await ask('repeat the preview')).text,/Arrange 1 panel.*Zoom out/s);
});
test('question or what-if shows a projection without replacing the selected preview',async()=>{
 const {ask}=fixture();
 await ask(initial);
 for(const q of [fix+'?','what if we '+fix]){
  assert.match((await ask(q)).text,/Select panel 3.*previous preview is still selected/s);
  assert.match((await ask('repeat the preview')).text,/Arrange 1 panel.*Blocked/s);
 }
});
test('ambiguous or incompatible edits and conflicting omissions cannot apply a prefix',async()=>{
 const {ask}=fixture();
 await ask('preview controls: zoom in then hide volume then zoom in');
 assert.match((await ask('replace zoom in with zoom out and change step two to show volume')).text,/matches steps 1 and 3/);
 assert.match((await ask('change step one to zoom out and skip step one')).text,/named twice/);
 assert.match((await ask('change step one to zoom out then change step two to panel two')).text,/does not fit step 2/);
 assert.match((await ask('change step one to zoom out and step two to place an order')).text,/kept the previous preview/);
 assert.match((await ask('repeat the preview')).text,/Zoom in.*Hide volume.*Zoom in/s);
 assert.match((await ask('change steps one and three to zoom out')).text,/Zoom out.*Hide volume.*Zoom out/s);
});
test('queued corrections cannot supersede another revision or a changed chart',async()=>{
 const {screen,queue,ask}=fixture();
 await ask(initial);
 const stale=queue(fix);
 await ask('change step one to two panels');
 assert.match((await stale.run()).text,/review changed/);
 const next=queue(fix);
 screen.k='silver';
 assert.match((await next.run()).text,/out of date/);
});
