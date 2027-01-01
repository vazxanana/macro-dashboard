import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const q='open charts on gold, and draw key levels';
function fixture(){
 const store=new Map(),calls=[],messages=[],go=[],drawn=[],noop=()=>{};
 const state={market:'nq',frame:'1h',layout:1,activeChart:1};
 const cx={market:()=>state.market,visible:()=>true,replay:()=>false,interval:()=>state.frame,bars:()=>Array(100)};
 const driver={};
 const env={window:{AureumPetTasks:tasks},document:{hidden:false,querySelector:()=>null},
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
 return {store,calls,messages,go,drawn,state,cx,env,
  start:()=>env.chartMarkupTurn(q,tasks.chartMarkupIntent(q)),
  arrive:()=>{env.chartPage=true;return env.carryOn();}};
}
test('Desk routes the exact screenshot command to full X Charts and draws one Gold map',async()=>{
 const p=fixture();
 await p.start();
 assert.equal(p.go[0][0],'/pro');
 assert.equal(p.go[0][2],p.store.get('key'));
 assert.equal(p.drawn.length,0);
 await p.arrive();await p.arrive();
 assert.deepEqual(p.calls,[['xau',null]]);
 assert.equal(p.drawn.length,1);
 assert.equal(p.drawn[0][0].kind,'keyMap');
 assert.equal(p.store.size,0);
 assert.equal(p.env.busy,false);
});
test('changed market, panel, replay, missing bars, tab switch or stop cannot draw',async()=>{
 for(const reason of ['market','panel','replay','bars','background','stop','other','expired','tamper','failure']){
  const p=fixture();await p.start();
  if(reason==='expired'||reason==='tamper'){
   const data=JSON.parse(p.store.get('key'));
   if(reason==='expired')data.at-=130000;else data.target.market='btc';
   p.store.set('key',JSON.stringify(data));
  }
  p.env.petWorld.chart=async()=>{
   p.state.market=reason==='market'?'nq':'xau';
   if(reason==='panel')p.state.activeChart++;
   if(reason==='replay')p.cx.replay=()=>true;
   if(reason==='bars')p.cx.bars=()=>[];
   if(reason==='background')p.env.document.hidden=true;
   if(reason==='other')p.store.set('key','new request');
   if(reason==='failure')throw Error();
  };
  if(reason==='stop')p.env.interruptibleRead=async(promise,ms,cancel)=>{cancel();return {reason:'stop'};};
  await p.arrive();
  assert.equal(p.drawn.length,0,reason);
  assert.equal(p.env.busy,false,reason);
 }
});
test('local-only, a pending request or cancelled navigation cannot trigger a new drawing',async()=>{
 const p=fixture();
 p.env.localOnly.checked=true;await p.start();
 assert.equal(p.go.length,0);
 p.env.localOnly.checked=false;await p.start();await p.start();
 assert.equal(p.go.length,1);
 p.env.chartPage=true;await p.env.carryOn('cancel');await p.arrive();
 assert.equal(p.drawn.length,0);
});
test('in the chart workspace the frame and instrument are checked before markup',async()=>{
 const p=fixture();p.env.chartPage=true;
 const text='open charts on gold 4h and draw fibonacci';
 await p.env.chartMarkupTurn(text,tasks.chartMarkupIntent(text));
 assert.deepEqual(p.calls,[['xau','4h']]);
 assert.equal(p.drawn[0][0].kind,'fib');
 assert.equal(p.go.length,0);
});
