import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const q='open gold 1h and draw key levels, then open bitcoin 4h and plot fibonacci';
function fixture(){
 const store=new Map(),calls=[],messages=[],go=[],drawn=[],noop=()=>{};
 const state={market:'nq',frame:'1h',layout:1,activeChart:1};
 const cx={market:()=>state.market,visible:()=>true,replay:()=>false,interval:()=>state.frame,bars:()=>Array(100)};
 const driver={chartBatchPanels:(targets,guard)=>{
  calls.push(targets);
  state.layout=targets.length;
  return {ok:true,select(i){
   if(!guard())return false;
   Object.assign(state,targets[i],{activeChart:i+1});return true;
  },current:i=>guard()&&state.activeChart===i+1};
 }};
 const undo=[];
 const api={...tasks,run:async plan=>{drawn.push([state.market,state.frame,plan[0].kind]);return {ok:true,text:'done'};},drawingUndo:()=>()=>{}};

 const env={window:{AureumPetTasks:api},context:noop,log:{lastElementChild:{}},showDrawingUndo:(r,result,name,focus)=>undo.push({name,focus}),document:{hidden:false,querySelector:()=>null},
  localOnly:{checked:false},chartPage:false,identityReady:true,busy:false,disposed:false,
  input:{value:''},status:{},location:{href:'https://example.test/'},onDesk:()=>driver,
  sessionStorage:{getItem:k=>store.get(k)??null,removeItem:k=>store.delete(k)},carryKey:'key',
  message:(...m)=>messages.push(m),clearRecovery:noop,clearPageRun:noop,working:b=>env.busy=b,
  queueDeparture:(...a)=>go.push(a),carriedRequest:null,setTimeout,clearTimeout,
  interruptibleRead:async promise=>({value:await promise}),doSteps:steps=>drawn.push(steps),
  petWorld:{now:Date.now,chartState:()=>state,drawingChart:()=>cx,chart:async(m,f)=>{
   calls.push([m,f]);state.market=m;state.frame=f||state.frame;
  },carry:(steps,_,target)=>{
   env.carriedRequest=JSON.stringify({steps,target,at:Date.now()});store.set('key',env.carriedRequest);return true;
  }}};
 runInNewContext(cut(' let handoffGeneration=','  if(!fresh()||!Array.isArray(left?.steps)')+'}',env);
 return {store,calls,messages,go,drawn,state,cx,env,driver,api,undo,
  start:()=>env.chartMarkupTurn(q,tasks.chartPanelsIntent(q)),
  arrive:()=>{env.chartPage=true;return env.carryOn();}};
}


test('a Desk request opens the full workspace once, verifies each drawing and restores panel one',async()=>{
 const p=fixture();await p.start();await p.arrive();await p.arrive();
 assert.equal(p.go[0][0],'/pro');
 assert.equal(p.calls.length,1);
 assert.deepEqual(p.drawn,[['xau','1h','keyMap'],['btc','4h','fib']]);
 assert.match(p.messages.at(-1)[1],/2 of 2 drawings complete/);
 assert.equal(p.state.activeChart,1);
 assert.equal(p.undo.length,2);
 assert.equal(p.undo[1].focus(),true);
 assert.equal(p.state.market,'btc');
 p.state.frame='1h';
 assert.equal(p.undo[1].focus(),false);
 assert.equal(p.env.busy,false);
});
test('a changed panel or missing receipt prevents a false success',async()=>{
 for(const cause of ['receipt','symbol','timeframe','layout','active']){
  const p=fixture();await p.start();
  const base=p.driver.chartBatchPanels;
  p.driver.chartBatchPanels=(...args)=>{
   const result=base(...args),select=result.select;
   result.select=i=>{
    if(!select(i))return false;
    if(i===1){
     if(cause==='symbol')p.state.market='xau';
     if(cause==='timeframe')p.state.frame='1h';
     if(cause==='layout')p.state.layout=3;
     if(cause==='active')p.state.activeChart=1;
     if(cause==='receipt')p.api.drawingUndo=()=>undefined;
    }
    return true;
   };return result;
  };
  await p.arrive();
  assert.match(p.messages.at(-1)[1],/1 of 2 drawings complete/,cause);
  assert.equal(p.undo.length,1);
  assert.equal(p.drawn.length,cause==='receipt'?2:1);
 }
});
test('a changed destination list cannot load a different chart',async()=>{
 const p=fixture();await p.start();
 const data=JSON.parse(p.store.get('key'));
 data.target.panels[1].market='eth';p.store.set('key',JSON.stringify(data));
 await p.arrive();
 assert.equal(p.calls.length,0);
 assert.equal(p.store.size,0);
});
test('unverified panels and expired sessions never trigger drawings',async()=>{
 const p=fixture();await p.start();
 p.driver.chartBatchPanels=()=>({ok:false,text:'Missing candles.'});
 await p.arrive();
 assert.equal(p.drawn.length,0);
 assert.equal(p.messages.at(-1)[1],'Missing candles.');
 const other=fixture();await other.start();await other.arrive();
 other.env.identityReady=false;
 assert.equal(other.undo[1].focus(),false);
});
