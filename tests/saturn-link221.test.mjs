import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import api from '../assets/pet-tasks.js';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf(' function chartRoutineStore('),src.indexOf(' // Only explicit defaults'));
function setup(grid=null,data=new Map()){
 const cx={series:{},replay:()=>false},state={market:'nq',frame:'15m',activeChart:1,layout:1};
 let clock=1000;
 const calls=[],answers=[];
 const row=()=>({isConnected:true,querySelector:()=>null,append(){}});
 const log={lastElementChild:row()};
 const world={Date:{now:()=>clock},who:{u:'test'},document:{hidden:false,querySelector:()=>null},
  localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
  onDesk:()=>({chartVisiblePanels:()=>grid}),window:{AureumPetTasks:api},chartPage:true,identityReady:true,disposed:false,localOnly:{checked:false},panel:{hidden:false},
  petWorld:{chartState:()=>state,drawingChart:()=>cx},log,clearRecovery(){},input:{value:''},status:{},scrollLatest(){},
  message(role,text){log.lastElementChild={...row(),previousElementSibling:log.lastElementChild};if(role==='assistant')answers.push(text);},
  element:()=>({append(){},dataset:{}}),chartMarkupTurn(q,intent){calls.push(intent);return true;}};
 const {capture,turn,repeat,copy,remember}=vm.runInNewContext(code+'\n;({capture:captureChartRoutine,turn:chartRoutineTurn,repeat:repeatDrawingRequest,copy:repeatDrawingTurn,remember:rememberDrawingSources})',world);
 return {state,cx,log,answers,calls,data,sources:rows=>remember(log.lastElementChild,grid,rows),copy:q=>copy(q,api),repeat:q=>repeat(q,api),ask:q=>turn(q,api),tick:t=>clock+=t,
  capture:(q,current=()=>true)=>capture(log.lastElementChild,q,api.chartRoutineIntent(q),current)};
}
test('capture stores the last verified chart setup without executing its steps again',()=>{
 const p=setup();
 p.capture('add SMA 50 then draw a blue box');
 p.ask('save that as London');
 assert.match(p.answers.at(-1),/Saved London/);
 assert.equal(p.calls.length,0);
 p.ask('show chart routine London');
 p.ask('run it');
 assert.equal(p.calls.length,1);
 assert.equal(p.calls[0].steps.length,2);
 p.ask('run it');
 assert.equal(p.calls.length,1);
});
test('changed panel, undo, expiry, or a newer message invalidate shortcuts',()=>{
 for(const change of ['undo','panel','expiry','message','series']){
  const p=setup();let current=true;
  p.capture('draw a box',()=>current);
  if(change==='undo')current=false;
  if(change==='panel')p.state.activeChart++;
  if(change==='expiry')p.tick(120000);
  if(change==='message')p.log.lastElementChild={};
  if(change==='series')p.cx.series={};
  p.ask('remember that as Test');
  assert.equal(p.data.size,0,change);
 }
});
test('review and run cannot be redirected to an updated routine',()=>{
 const p=setup();
 p.ask('save chart routine X: draw a box');
 p.ask('show chart routine X');
 const [key]=p.data.keys(),command='add SMA 20';
 p.data.set(key,JSON.stringify([{name:'X',command,plan:JSON.stringify(api.chartRoutineIntent(command))}]));
 p.ask('run it');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/changed/);
});

const grid=Object.freeze({activeChart:1,panels:[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'}]});
test('run it across the reviewed layout keeps the original driver snapshot',()=>{
 const p=setup(grid);
 p.ask('save chart routine London: draw a blue box');
 p.ask('show chart routine London');
 p.ask('run it on all open charts');
 assert.equal(p.calls[0].snapshot,grid);
 assert.equal(p.calls[0].panelSteps.length,2);
});
test('a replaced routine cannot be dispatched across a reviewed layout',()=>{
 const p=setup(grid);
 p.ask('save chart routine London: draw a blue box');
 p.ask('show chart routine London');
 const [key]=p.data.keys(),command='add SMA 20';
 p.data.set(key,JSON.stringify([{name:'London',command,plan:JSON.stringify(api.chartRoutineIntent(command))}]));
 p.ask('run it on both');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/changed/);
});
test('other panel accepts local drawings and refuses shared studies',()=>{
 const p=setup(grid);
 p.ask('save chart routine London: add EMA 20 then draw a box');
 p.ask('run London on the other chart');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/Indicators apply/);
 p.ask('save chart routine Levels: draw a blue box');
 p.ask('run Levels on the other chart');
 assert.equal(p.calls[0].snapshot,grid);
 assert.equal(p.calls[0].panelSteps.length,1);
});

test('repeat carries instructions and the verified grid, without source prices or studies',()=>{
 const p=setup(grid);
 p.capture('draw purple fibonacci then draw a blue box');
 const plan=p.repeat('do the same on Nasdaq');
 assert.equal(plan.snapshot,grid);
 assert.equal(plan.panels[0].drawings.length,0);
 assert.deepEqual(Array.from(plan.panels[1].drawings),['draw purple fibonacci','draw a blue box']);
 assert.deepEqual(Array.from(plan.panelSteps,s=>s.index),[1,1]);
 assert.equal(plan.indicators.length,0);
 assert.equal(p.repeat('do the same on Gold').panels,undefined);
});
test('repeat requires a current source, an adjacent reply, and a live shortcut',()=>{
 for(const change of ['undo','expired','newer','series','panel']){
  const p=setup(grid);let current=true;
  p.capture('draw a box',()=>current);
  if(change==='undo')current=false;
  if(change==='expired')p.tick(120000);
  if(change==='newer')p.log.lastElementChild={};
  if(change==='series')p.cx.series={};
  if(change==='panel')p.state.activeChart++;
  assert.equal(p.repeat('same on the other chart')?.panels,undefined,change);
 }
 const p=setup(grid);
 p.capture('add EMA 20 then draw a box');
 assert.equal(p.repeat('same on the other chart'),null);
});
test('copying to other charts cannot expand past eight drawings',()=>{
 const p=setup({activeChart:1,panels:[...grid.panels,{market:'es',frame:'1h'},{market:'btc',frame:'5m'}]});
 p.capture('draw a box then draw fibonacci then draw key levels');
 assert.match(p.repeat('draw the same on all other charts').panelError,/eight/);
});

test('correcting a missing selection uses the same source and only the requested drawing',()=>{
 const p=setup(grid);
 p.capture('draw purple fibonacci then draw a blue box');
 p.copy('copy only the trend line to Nasdaq');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/purple Fibonacci.*blue box/);
 p.copy('copy only the Fibonacci to Nasdaq in green');
 assert.equal(p.calls.length,1);
 assert.equal(p.calls[0].snapshot,grid);
 assert.deepEqual(Array.from(p.calls[0].panelSteps,s=>s.drawing),['draw green fibonacci']);
 assert.equal(p.calls[0].panels[0].drawings.length,0);
});
test('retry cannot renew an expired, detached or undone source',()=>{
 for(const change of ['expiry','undo','detach']){
  const p=setup(grid);let valid=true;
  p.capture('draw a blue box',()=>valid);
  const original=p.log.lastElementChild;
  p.tick(119000);
  p.copy('copy only the Fibonacci to Nasdaq');
  assert.equal(p.calls.length,0);
  if(change==='expiry')p.tick(1000);
  if(change==='undo')valid=false;
  if(change==='detach')original.isConnected=false;
  p.copy('copy just the box to panel 2');
  assert.match(p.calls[0].panelError,/changed|expired/,change);
  assert.equal(p.calls[0].panels,undefined);
 }
});

test('copy instructions keep independent panel lists and command order after a correction',()=>{
 const triple={activeChart:1,panels:[...grid.panels,{market:'btc',frame:'4h'}]};
 const p=setup(triple);
 p.capture('draw purple fibonacci then draw a blue box');
 p.copy('copy the Fibonacci to Nasdaq in green and the box to panel 4 in orange');
 assert.equal(p.calls.length,0);
 p.copy('copy the box to panel 3 in orange then copy the Fibonacci to Nasdaq in green');
 assert.equal(p.calls.length,1);
 const plan=p.calls[0];
 assert.equal(plan.snapshot,triple);
 assert.deepEqual(Array.from(plan.panels,p=>Array.from(p.drawings)),[[],['draw green fibonacci'],['draw an orange box']]);
 assert.deepEqual(Array.from(plan.panelSteps,s=>s.index),[2,1]);
 assert.equal(plan.indicators.length,0);
});
test('a valid selection cannot run if its source is undone after a rejected compound copy',()=>{
 const p=setup(grid);let valid=true;
 p.capture('draw purple fibonacci then draw a blue box',()=>valid);
 p.copy('copy the Fibonacci to Nasdaq in green and the box to panel 3 in orange');
 valid=false;
 p.copy('copy the Fibonacci to Nasdaq in green and the box to panel 2 in orange');
 assert.equal(p.calls.length,1);
 assert.match(p.calls[0].panelError,/changed|expired/);
 assert.equal(p.calls[0].panelSteps,undefined);
});

const tripleGrid={activeChart:2,panels:[...grid.panels,{market:'btc',frame:'4h'}]};
test('source validation runs only for participating charts and never leaks into the execution plan',()=>{
 const p=setup(tripleGrid),checks=[];
 p.sources([
  {source:1,drawings:['draw green fibonacci'],current:()=>{checks.push(1);return false;}},
  {source:2,drawings:['draw an orange box'],current:()=>{checks.push(2);return true;}}
 ]);
 const plan=p.repeat('copy the box from Bitcoin to Nasdaq in teal');
 assert.equal(plan.snapshot,tripleGrid);
 assert.deepEqual(checks,[2]);
 assert.deepEqual(JSON.parse(JSON.stringify(plan.panelSteps)),[{index:1,drawing:'draw a teal box'}]);
 assert.deepEqual(Array.from(plan.panels,p=>p.drawings.length),[0,1,0]);
 const stale=p.repeat('copy the box from Bitcoin to Nasdaq in teal and the Fibonacci from Nasdaq to Bitcoin in red');
 assert.match(stale.panelError,/changed|expired/);
 assert.equal(stale.panelSteps,undefined);
 assert.deepEqual(checks,[2,2,1]);
});
test('an ambiguous source can be corrected without repeating the original request',()=>{
 const p=setup(tripleGrid);
 p.sources([1,2].map(source=>({source,drawings:['draw a blue box'],current:()=>true})));
 p.copy('copy the box to Gold');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/panel 2.*panel 3/);
 p.copy('copy the box from Bitcoin to Gold in orange');
 assert.equal(p.calls.length,1);
 assert.equal(p.calls[0].panelSteps[0].drawing,'draw an orange box');
 assert.equal(p.calls[0].panelSteps[0].index,0);
});

function sourcePrompt(){
 const p=setup(tripleGrid);
 let valid=true;
 p.sources([1,2].map(source=>({source,drawings:['draw a blue box over the last '+(source*20)+' candles'],current:()=>valid})));
 p.copy('copy the box to Gold in teal');
 assert.equal(p.calls.length,0);
 return {...p,undo:()=>valid=false};
}
test('a short answer resolves the offered source and retains destination, range and colour',()=>{
 const p=sourcePrompt();
 p.copy('panel 1');
 assert.equal(p.calls.length,0);
 p.copy('from Bitcoin');
 assert.equal(p.calls.length,1);
 assert.equal(p.calls[0].snapshot,tripleGrid);
 assert.deepEqual(JSON.parse(JSON.stringify(p.calls[0].panelSteps)),[{index:0,drawing:'draw a teal box over the last 40 candles'}]);
});
test('short answers are bound to one live prompt and cannot extend the original deadline',()=>{
 for(const reason of ['expiry','undo','message']){
  const p=sourcePrompt();
  if(reason==='expiry'){p.tick(119999);p.copy('panel 1');p.tick(1);}
  if(reason==='undo')p.undo();
  if(reason==='message')p.log.lastElementChild={};
  p.copy('from panel 2');
  assert.ok(!p.calls.some(plan=>plan.panelSteps),reason);
 }
 const p=sourcePrompt();
 assert.equal(p.copy('from Bitcoin then cancel orders'),null);
 assert.equal(p.calls.length,0);
});

function twoQuestions(){
 const p=setup(tripleGrid);
 p.sources([1,2].map(source=>({source,drawings:[
  'draw a blue box over the last '+source*20+' candles',
  'draw green fibonacci over the last '+source*20+' candles'
 ],current:()=>true})));
 p.copy('copy the box to Gold in teal and the Fibonacci to Gold in red');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/the box/);
 return p;
}
test('two answers retain independent ranges and accept the same source when requested',()=>{
 for(const reply of ['same one','from Nasdaq']){
  const p=twoQuestions();
  p.copy('from Bitcoin');
  assert.equal(p.calls.length,0);
  assert.match(p.answers.at(-1),/panel 3 for the box.*the Fibonacci/);
  p.copy('panel 1');
  assert.equal(p.calls.length,0);
  assert.match(p.answers.at(-1),/the Fibonacci/);
  p.copy(reply);
  assert.equal(p.calls.length,1);
  assert.deepEqual(Array.from(p.calls[0].panelSteps,s=>s.drawing),[
   'draw a teal box over the last 40 candles',
   'draw red fibonacci over the last '+(reply==='same one'?40:20)+' candles'
  ]);
 }
});
test('cancel and expiry after the first answer leave both requests unexecuted',()=>{
 const p=twoQuestions();
 p.copy('panel 2');
 p.copy('cancel copy');
 assert.match(p.answers.at(-1),/cancelled/);
 assert.equal(p.copy('panel 3'),null);
 assert.equal(p.calls.length,0);
 const late=twoQuestions();
 late.tick(119999);late.copy('panel 2');late.tick(1);late.copy('panel 3');
 assert.equal(late.calls.length,1);
 assert.match(late.calls[0].panelError,/expired/);
 assert.equal(late.calls[0].panelSteps,undefined);
});

test('one answer can assign both sources in either order without triggering a second prompt',()=>{
 for(const [reply,box,fib] of [
  ['Bitcoin for the box and Nasdaq for Fibonacci',40,20],
  ['Fibonacci from panel 3, box from panel 2',20,40],
  ['use Bitcoin for both',40,40]
 ]){
  const p=twoQuestions();
  p.copy(reply);
  assert.equal(p.answers.length,1,reply);
  assert.equal(p.calls.length,1,reply);
  assert.deepEqual(Array.from(p.calls[0].panelSteps,s=>s.drawing),[
   'draw a teal box over the last '+box+' candles','draw red fibonacci over the last '+fib+' candles'
  ]);
 }
});
test('invalid combined answers keep the original choices without extending expiry',()=>{
 const p=twoQuestions();
 p.tick(119999);
 p.copy('panel 1 for the box and Nasdaq for Fibonacci');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/panel 2.*panel 3/);
 p.tick(1);
 p.copy('use Bitcoin for both');
 assert.match(p.calls[0].panelError,/expired/);
 assert.equal(p.calls[0].panelSteps,undefined);
});

test('changing an earlier answer updates the source without drawing or losing the pending question',()=>{
 const p=twoQuestions();
 p.copy('from Nasdaq');
 p.copy('actually, use Bitcoin for the box');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/panel 3 for the box.*the Fibonacci/);
 p.copy('from Nasdaq');
 assert.equal(p.calls.length,1);
 assert.deepEqual(Array.from(p.calls[0].panelSteps,s=>s.drawing),[
  'draw a teal box over the last 40 candles','draw red fibonacci over the last 20 candles'
 ]);
});
test('backtracking discards only the last answer and retains the original expiry',()=>{
 const p=twoQuestions();
 p.copy('panel 3');
 p.copy('Change previous answer');
 assert.match(p.answers.at(-1),/source.*the box/);
 p.copy('panel 2');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/panel 2 for the box.*the Fibonacci/);
 p.copy('same one');
 assert.equal(p.calls[0].panelSteps.length,2);
 assert.ok(p.calls[0].panelSteps.every(s=>s.drawing.endsWith('20 candles')));
 const late=twoQuestions();
 late.copy('panel 3');late.tick(119999);late.copy('go back');late.tick(1);late.copy('panel 2');
 assert.equal(late.calls[0].panelSteps,undefined);
 assert.match(late.calls[0].panelError,/expired/);
});

test('a named answer to the current question still selects that source after a correction',()=>{
 const p=twoQuestions();
 p.copy('from Nasdaq');
 p.copy('change the box to panel 3');
 p.copy('use Nasdaq for Fibonacci');
 assert.equal(p.calls.length,1);
 assert.deepEqual(Array.from(p.calls[0].panelSteps,s=>s.drawing),[
  'draw a teal box over the last 40 candles','draw red fibonacci over the last 20 candles'
 ]);
});

function earlierSetup(){
 const p=setup(tripleGrid);
 const next=()=>{p.log.lastElementChild={isConnected:true,previousElementSibling:p.log.lastElementChild};};
 const add=(source,drawing,current=()=>true)=>p.sources([{source,drawings:[drawing],current}]);
 let valid=true;
 add(2,'draw an orange box over the last 60 candles');
 next();add(2,'draw a green box over the last 40 candles',()=>valid);
 next();add(0,'mark highs and lows');
 return {...p,next,undo:()=>valid=false};
}
test('earlier and first copies use distinct matching replies without including the newest drawing turn',()=>{
 const p=earlierSetup();
 const earlier=p.repeat('copy the earlier box from Bitcoin to Gold in teal');
 assert.equal(earlier.snapshot,tripleGrid);
 assert.equal(earlier.panelSteps[0].drawing,'draw a teal box over the last 40 candles');
 assert.equal(earlier.panelSteps[0].index,0);
 p.next();
 const first=p.repeat('copy the first box from panel 3 to Nasdaq');
 assert.equal(first.panelSteps[0].drawing,'draw an orange box over the last 60 candles');
 assert.equal(first.panelSteps[0].index,1);
 assert.ok(p.repeat('copy the previous highs and lows from Gold to NQ').panelError);
});
test('a stale earlier match cannot be silently replaced, renewed or recovered in another transcript',()=>{
 for(const reason of ['undo','expired','other chat']){
  const p=earlierSetup();
  if(reason==='undo')p.undo();
  if(reason==='expired')p.tick(120000);
  if(reason==='other chat')p.log.lastElementChild={isConnected:true};
  p.copy('copy the earlier box from Bitcoin to Nasdaq');
  assert.ok(p.calls[0].panelError,reason);
  assert.equal(p.calls[0].panelSteps,undefined);
 }
});

test('saved earlier command survives expiry and reload without carrying chart coordinates',()=>{
 const p=earlierSetup();
 p.ask('save the earlier box from Bitcoin as Range');
 assert.match(p.answers.at(-1),/Saved Range/);
 p.ask('save the original box from Bitcoin as Range');
 assert.equal(JSON.parse([...p.data.values()][0])[0].command,'draw a green box over the last 40 candles');
 p.undo();
 const fresh=setup(tripleGrid,p.data);
 fresh.tick(120001);
 fresh.ask('run chart routine Range on panel 1');
 assert.equal(fresh.calls[0].panelSteps[0].drawing,'draw a green box over the last 40 candles');
});
test('removed and expired earlier marks cannot create a saved routine',()=>{
 for(const change of [p=>p.undo(),p=>p.tick(120000)]){
  const p=earlierSetup();change(p);
  p.ask('save the earlier box from Bitcoin as Range');
  assert.equal(p.data.size,0);
  assert.equal(p.calls.length,0);
 }
});

test('same on a named market carries a current setup once and never uses a bare price query',()=>{
 const p=setup();
 p.capture('add EMA 50 then draw a blue box over 40 candles');
 p.ask('gold');
 assert.equal(p.calls.length,0);
 p.ask('same on Gold');
 assert.equal(p.calls[0].market,'xau');
 assert.equal(p.calls[0].frame,'15m');
 assert.equal(p.calls[0].steps[1].drawing,'draw a blue box over the last 40 candles');
 p.ask('same on Gold');
 assert.equal(p.calls.length,1);
});
test('stale setups cannot be redirected to a fresh symbol',()=>{
 for(const change of ['undo','expiry','chart','panel','message']){
  const p=setup();
  let current=true;
  p.capture('draw a blue box',()=>current);
  if(change==='undo')current=false;
  if(change==='expiry')p.tick(120000);
  if(change==='chart')p.state.market='btc';
  if(change==='panel')p.state.activeChart=2;
  if(change==='message')p.log.lastElementChild={isConnected:true};
  p.ask('same on Gold');
  assert.equal(p.calls.length,0,change);
 }
});

test('a clarification keeps the target and revises just the chosen drawing',()=>{
 const p=setup();
 p.capture('add EMA 50 then draw a blue box then draw green Fibonacci over 40 bars');
 p.ask('same on Gold but make it orange and use sixty candles');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/Which drawing.*box.*fibonacci/);
 p.ask('the Fibonacci');
 assert.equal(p.calls.length,1);
 assert.equal(p.calls[0].market,'xau');
 assert.deepEqual(p.calls[0].steps,[{indicators:[{t:'ema',n:50}]},{drawing:'draw a blue box'},{drawing:'draw orange fibonacci over the last 60 candles'}]);
});
test('answering a drawing clarification cannot revive expired or undone marks',()=>{
 for(const change of ['expiry','undo','panel']){
  const p=setup();let valid=true;
  p.capture('draw a box then draw fibonacci',()=>valid);
  p.tick(110000);p.ask('same on Gold but use 90 bars');
  if(change==='expiry')p.tick(10000);
  if(change==='undo')valid=false;
  if(change==='panel')p.state.activeChart=2;
  p.ask('second');
  assert.equal(p.calls.length,0);
  assert.match(p.answers.at(-1),/expired/);
 }
});

test('an ambiguous answer preserves the original question and never extends its deadline',()=>{
 const p=setup();
 p.capture('draw a blue box then draw blue fibonacci');
 p.ask('same on Gold but use 60 candles');
 p.tick(110000);
 p.ask('the blue one');
 assert.match(p.answers.at(-1),/More than one/);
 assert.equal(p.calls.length,0);
 p.tick(10000);
 p.ask('number two');
 assert.match(p.answers.at(-1),/expired/);
 assert.equal(p.calls.length,0);
});
test('cancel after a mismatch leaves the original chart alone',()=>{
 const p=setup();
 p.capture('draw a blue box then draw green fibonacci');
 p.ask('same on Gold but make it orange');
 p.ask('the red one');
 assert.match(p.answers.at(-1),/None of those/);
 p.ask('Cancel change');
 assert.match(p.answers.at(-1),/Cancelled/);
 p.ask('change only the Fibonacci');
 assert.equal(p.calls.length,0);
});
