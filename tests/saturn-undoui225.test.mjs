import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf(' function showDrawingUndo('),src.indexOf(' async function doSteps('));
function setup(){
 const buttons=[],removed=[],row={isConnected:true,append(){}},state={activeChart:2},localOnly={checked:false};
 const api={canUndoDrawingOnly:r=>!r.invalid,drawingUndo:r=>()=>{
  if(r.fail)return {ok:false,text:'Study changed.'};
  removed.push(r.id);return {ok:true,text:'Removed.'};
 }};
 const ctx={window:{AureumPetTasks:api},petWorld:{chartState:()=>state},nearLatest:()=>false,
  element:(tag,_,label)=>{const el={append(){}};if(label==="Undo")buttons.push(el);return el;},disposed:false,identityReady:true,busy:false,panel:{hidden:false},
  document:{hidden:false,querySelector:()=>null},localOnly,status:{}};
 const show=vm.runInNewContext(code+';showDrawingUndo',ctx);
 const grid=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'}];
 const receipts=[{id:1},{id:2},{id:3}];
 const focus=i=>{state.activeChart=i+1;return true;};
 for(const r of receipts)show(row,r,'Undo',()=>focus(r.id%2),focus,grid,r.id%2,r.id===2?'fib':'box');
 return {batch:show.actions.get(row),removed,receipts,ctx,state,row,buttons};
}
test('a stale drawing blocks the entire group before detachment and restores focus',()=>{
 const p=setup();p.receipts[0].invalid=true;
 assert.match(p.batch.run(),/Removed 0 of 3/);
 assert.deepEqual(p.removed,[]);assert.equal(p.state.activeChart,2);
});
test('partial undo stops at first failure and retries only pending receipts',()=>{
 const p=setup();p.receipts[1].fail=true;
 assert.match(p.batch.run(),/Removed 1 of 3.*Study changed/);
 assert.deepEqual(p.removed,[3]);assert.equal(p.state.activeChart,2);
 p.receipts[1].fail=false;
 assert.match(p.batch.run(),/Removed 2 of 2/);
 assert.deepEqual(p.removed,[3,2,1]);assert.equal(p.batch.all.disabled,true);
 p.batch.run();assert.deepEqual(p.removed,[3,2,1]);
});
test('disconnect, privacy mode, hidden page and busy state block grouped undo',()=>{
 for(const change of [p=>p.row.isConnected=false,p=>p.ctx.localOnly.checked=true,
  p=>p.ctx.document.hidden=true,p=>p.ctx.busy=true,p=>p.ctx.identityReady=false]){
  const p=setup();change(p);p.batch.run();assert.deepEqual(p.removed,[]);
 }
});

test('a scoped request leaves unrelated stale drawings untouched and restores panel focus',()=>{
 const p=setup();
 p.receipts[0].invalid=true;
 assert.match(p.batch.run(0),/Removed 1 of 1.*panel 1/);
 assert.deepEqual(p.removed,[2]);
 assert.equal(p.state.activeChart,2);
 assert.match(p.batch.run(0),/No drawings left/);
 assert.match(p.batch.run(1),/Removed 0 of 2/);
 assert.deepEqual(p.removed,[2]);
 p.receipts[0].invalid=false;
 assert.match(p.batch.run(1),/Removed 2 of 2/);
 assert.deepEqual(p.removed,[2,3,1]);
 assert.equal(p.batch.all.disabled,true);
});
test('invalid panel numbers never widen a scoped undo to all drawings',()=>{
 const p=setup();
 for(const index of [-1,2,'0',false,NaN])assert.match(p.batch.run(index),/Choose a panel/);
 assert.deepEqual(p.removed,[]);
});

test('singular typed removal refuses duplicate matches until disambiguated',()=>{
 const p=setup();
 assert.match(p.batch.run(1,{kind:'box',plural:false}),/More than one/);
 assert.deepEqual(p.removed,[]);
 assert.match(p.batch.run(1,{kind:'box',plural:true}),/Removed 2 of 2/);
 assert.deepEqual(p.removed,[3,1]);
 assert.match(p.batch.run(null,{kind:'box',plural:true}),/No matching/);
 assert.equal(p.state.activeChart,2);
 assert.match(p.batch.run(0,{kind:'fib',plural:false}),/Removed 1 of 1/);
 assert.deepEqual(p.removed,[3,1,2]);
});
test('a type filter never widens to other marks or another panel',()=>{
 const p=setup();
 for(const filter of [{kind:'fib'}, {kind:'trend'}, {}])
  assert.match(p.batch.run(1,filter),/No matching/);
 assert.deepEqual(p.removed,[]);
 p.receipts[1].invalid=true;
 p.batch.run(null,{kind:'box',plural:true});
 assert.deepEqual(p.removed,[3,1]);
});

const boxes={index:null,kind:'box',plural:true};
const goldFib={index:0,kind:'fib',plural:false};
test('multi-removal checks every selection before detaching anything',()=>{
 for(const last of [{...boxes,plural:false},{...goldFib,index:1},{...goldFib,index:3},null,{}]){
  const p=setup();
  assert.match(p.batch.run(null,[goldFib,last]),/Nothing was removed/);
  assert.deepEqual(p.removed,[]);
  assert.equal(p.state.activeChart,2);
 }
 const p=setup();
 p.receipts[1].invalid=true;
 assert.match(p.batch.run(null,[boxes,goldFib]),/Removed 0 of 3/);
 assert.deepEqual(p.removed,[]);
 assert.equal(p.state.activeChart,2);
});
test('overlapping requests share one removal per receipt in clause order',()=>{
 const p=setup();
 const response=p.batch.run(null,[goldFib,boxes,{...boxes,index:1}]);
 assert.match(response,/Removed 3 of 3.*XAU 1h.*NQ 15m/);
 assert.deepEqual(p.removed,[2,3,1]);
 assert.equal(p.state.activeChart,2);
 assert.equal(p.batch.all.disabled,true);
});
test('runtime interruption reports only completed panels and preserves pending controls',()=>{
 const p=setup();
 p.receipts[2].fail=true;
 const response=p.batch.run(null,[goldFib,boxes]);
 assert.match(response,/Removed 1 of 3.*XAU 1h.*Study changed/);
 assert.doesNotMatch(response,/NQ/);
 assert.deepEqual(p.removed,[2]);
 assert.equal(p.state.activeChart,2);
 p.receipts[2].fail=false;
 p.batch.run(null,boxes);
 assert.deepEqual(p.removed,[2,3,1]);
});

test('individual undo returns focus to the panel selected at click time on success and failure',()=>{
 for(const failure of [true,false]){
  const p=setup();
  p.state.activeChart=1;
  p.receipts[0].fail=failure;
  p.buttons[0].onclick();
  assert.equal(p.state.activeChart,1);
  assert.deepEqual(p.removed,failure?[]:[1]);
  assert.equal(p.ctx.status.textContent,failure?'Study changed.':'Removed.');
 }
});
