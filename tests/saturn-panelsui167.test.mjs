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
  start:(text=q)=>env.chartMarkupTurn(text,tasks.chartPanelsIntent(text)),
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

function studyFixture(fail=false){
 const p=fixture(),open=p.driver.chartBatchPanels;
 p.driver.chartBatchPanels=(...args)=>({...open(...args),studies(list){
  p.drawn.push(list.map(x=>x.t));
  return fail?{ok:false,text:'Missing data on panel two.'}:{ok:true,text:'Studies verified.'};
 }});
 return p;
}
test('shared studies run once in spoken order with market-specific Undo',async()=>{
 const p=studyFixture();
 await p.start('open Gold 1h and BTC 4h side by side, plot Fibonacci on BTC then add EMA 20 and RSI 14 on both then draw key levels on Gold');
 await p.arrive();await p.arrive();
 assert.deepEqual(p.drawn,[['btc','4h','fib'],['ema','rsi'],['xau','1h','keyMap']]);
 assert.equal(p.state.activeChart,1);
 assert.equal(p.undo.length,2);
 assert.equal(p.undo[0].focus(),true);assert.equal(p.state.market,'btc');
 assert.equal(p.undo[1].focus(),true);assert.equal(p.state.market,'xau');
 assert.match(p.messages.at(-1)[1],/2 of 2 drawings complete.*Studies verified/s);
});
test('failed shared studies stop later drawings while preserving earlier Undo',async()=>{
 const p=studyFixture(true);
 await p.start('open Gold 1h and BTC 4h side by side, plot Fibonacci on BTC then add MACD on both then draw key levels on Gold');
 await p.arrive();
 assert.deepEqual(p.drawn,[['btc','4h','fib'],['macd']]);
 assert.equal(p.undo.length,1);
 assert.match(p.messages.at(-1)[1],/1 of 2 drawings complete.*Missing data on panel two/s);
 assert.doesNotMatch(p.messages.at(-1)[1],/Studies verified/);
});
test('an indicator-only comparison reports the panels without empty drawing counts',async()=>{
 const p=studyFixture();
 await p.start('compare Gold and BTC with EMA 20 and RSI 14');await p.arrive();
 assert.deepEqual(p.drawn,[['ema','rsi']]);
 assert.equal(p.undo.length,0);
 assert.match(p.messages.at(-1)[1],/Studies verified.*XAU.*BTC/s);
 assert.doesNotMatch(p.messages.at(-1)[1],/0 of 0|undefined/);
});

function followFixture(){
 const p=fixture(),open=p.driver.chartBatchPanels;
 const panels=[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'}];
 const snapshot={panels,activeChart:2};
 Object.assign(p.state,panels[1],{layout:2,activeChart:2});
 p.env.chartPage=true;
 p.driver.chartVisiblePanels=()=>snapshot;
 p.driver.chartBatchPanels=(targets,guard,original)=>{
  assert.equal(original,snapshot);
  assert.deepEqual(JSON.parse(JSON.stringify(targets)),panels);
  return {...open(targets,guard),studies(list){
   p.drawn.push(list.map(x=>x.t));return {ok:true,text:'Verified indicators.'};
  }};
 };
 p.follow=async text=>{
  const intent=p.env.visiblePanelRequest(text,p.api);
  assert.ok(intent,text);
  await p.env.chartMarkupTurn(text,intent);
 };
 return p;
}
test('a spoken-order follow-up binds to the current grid and restores the original active market',async()=>{
 const p=followFixture();
 await p.follow('add RSI to both then draw Fibonacci on the other chart');
 assert.deepEqual(p.drawn,[['rsi'],['xau','1h','fib']]);
 assert.equal(p.state.activeChart,2);
 assert.equal(p.state.market,'btc');
 assert.equal(p.go.length,0);
 assert.equal(p.store.size,0);
 assert.equal(p.undo.length,1);
 assert.equal(p.undo[0].focus(),true);
 assert.equal(p.state.market,'xau');
});
test('unavailable or ambiguous panels never fall through to an active-panel action',async()=>{
 const p=followFixture();
 for(const q of ['draw Fibonacci on panel 3','add RSI 14 to Gold','draw key levels on both then add EMA 20 on the second chart']){
  await p.follow(q);
  assert.match(p.messages.at(-1)[1],/panel number/);
 }
 p.driver.chartVisiblePanels=()=>null;
 await p.follow('draw Fibonacci on the other chart');
 assert.match(p.messages.at(-1)[1],/fresh candles/);
 assert.deepEqual(p.drawn,[]);
 assert.deepEqual(p.calls,[]);
});
test('a rejected grid snapshot cannot trigger a layout switch or a retry against the active panel',async()=>{
 const p=followFixture();
 p.driver.chartBatchPanels=()=>({ok:false,text:'Grid changed.'});
 await p.follow('draw key levels on the first chart');
 assert.equal(p.messages.at(-1)[1],'Grid changed.');
 assert.deepEqual(p.drawn,[]);
 assert.deepEqual(p.calls,[]);
 assert.equal(p.state.activeChart,2);
});
test('ordinary chart, study and trading requests retain their routes',()=>{
 const p=followFixture();
 for(const q of ['open Gold and Bitcoin with EMA 20','draw Fibonacci','add RSI 14','buy gold on the second chart','set a reminder for tomorrow'])
  assert.equal(p.env.visiblePanelRequest(q,p.api),null,q);
});
