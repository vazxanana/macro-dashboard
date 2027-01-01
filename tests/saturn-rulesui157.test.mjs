import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
function cut(start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i);
 assert.ok(i>=0&&j>i);
 return source.slice(i,j);
}
function fixture(){
 const calls=[],messages=[];
 let controls;
 function element(tag,cls,text){
  return {tag,text,style:{},children:[],dataset:{},isConnected:true,setAttribute(){},
   append(child){
    child.parentElement=this;this.children.push(child);
    if(child.dataset.ruleButtons)controls=child;
   },remove(){this.isConnected=false;for(const c of this.children)c.isConnected=false;controls=null;}};
 }
 const noop=()=>{},log={querySelector:()=>controls};
 const driver={chartRules:async(cmd,signal)=>{
  calls.push(cmd);
  return {ok:true,text:'private',revision:'r1',items:[{index:1,on:true,label:'RSI'}]};
 }};
 const env={window:{AureumPetTasks:tasks,AureumPageCompanion:{pet:driver}},log,status:{},input:{value:'',focus:noop},element,
  clearRecovery:noop,clearPageRun:noop,clearBacktest:noop,scrollLatest:noop,message:(...args)=>{
    messages.push(args);const row=log.lastElementChild=element('div');row.dataset.role=args[0];
  },AbortController,setTimeout,clearTimeout,working:v=>env.busy=v,activeStop:null,
  busy:false,identityReady:true,disposed:false,careMute:false,live:null,moods:null,chartPage:true,chartAppearanceTurn:noop};
 const ask=runInNewContext(cut(' async function interruptibleRead(',' function runChartTask(')+
  cut(' async function chartRulesTurn(',' // The local paper account')+
  cut(' async function ask(q,voiceCheck=null,trendToken=null){',"   if(typeof chartDataTurn==='function'){")+"}return 'fallthrough';}ask",env);
 const button=action=>controls.children.find(n=>n.dataset.ruleAction===action);
 return {ask,env,button,calls,messages,driver};
}
test('a detached numbered command refreshes the list without taking action',async()=>{
 const {ask,calls,messages,env}=fixture();
 await ask('delete condition alert 1');
 assert.deepEqual(calls.map(c=>c.action),['list']);
 assert.match(messages.at(-1)[1],/Choose/);
 await ask('pause condition alert 1');
 assert.equal(calls[1].revision,'r1');
 assert.equal(calls[1].index,1);
 env.log.lastElementChild={};
 await ask('delete condition alert 1');
 assert.equal(calls[2].action,'list');
 assert.ok(messages.every(m=>!m[2]&&!m[3]&&m[4]));
 assert.equal(messages.at(-1)[8].private,true);
});
test('preview is local, creation uses the reviewed revision and ignores a double click',async()=>{
 const {ask,button,calls,env}=fixture();
 await ask('alert me when RSI crosses above 70');
 const create=button('create');
 env.input.value='draft';create.onclick();env.input.value='';
 assert.equal(calls.length,1);
 create.onclick();create.onclick();
 assert.deepEqual(calls.map(c=>c.action),['preview','create']);
 assert.equal(calls[1].revision,'r1');
 assert.deepEqual(calls[1].all,calls[0].all);
});
test('screening a preview without an explicit timeframe retains the chart default',async()=>{
 const {ask,button,calls}=fixture();
 await ask('alert me when EMA 20 crosses below EMA 50');
 button('screener').onclick();
 assert.equal(calls[1].action,'screener');
 assert.equal(Object.hasOwn(calls[1],'tf'),false);
});
test('no cross-session buttons, stale response or silent retry after a timeout',async()=>{
 const {ask,button,calls,driver,env,messages}=fixture();
 await ask('list my condition alerts');
 const b=button('pause');
 env.window.AureumPageCompanion.pet={};b.onclick();
 assert.equal(calls.length,1);
 env.window.AureumPageCompanion.pet=driver;
 let fire,abort,writes=0;
 env.setTimeout=fn=>{fire=fn;};
 driver.chartRules=(cmd,signal)=>{writes++;abort=signal;return new Promise(()=>{});};
 const turn=ask('pause condition alert 1');
 fire();await turn;
 assert.ok(abort.aborted);
 assert.equal(writes,1);
 assert.match(messages.at(-1)[1],/verify/);
 assert.equal(env.busy,false);
});
test('malformed and unrelated commands cannot create rules',async()=>{
 const {ask,calls}=fixture();
 await ask('create condition alert when RSI 14 exceeds 10 then buy');
 assert.equal(await ask('open trade panel'),'fallthrough');
 assert.equal(calls.length,0);
});
