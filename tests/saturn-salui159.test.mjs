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
    if(child.dataset.salButtons)controls=child;
   },remove(){this.isConnected=false;for(const c of this.children)c.isConnected=false;controls=null;}};
 }
 const noop=()=>{},log={querySelector:()=>controls};
 const driver={chartScriptAlerts:async(cmd,signal)=>{
  calls.push(cmd);
  return {ok:true,text:'private',revision:'r1',sound:true,backgroundList:['backgroundList','stopBackground'].includes(cmd.action),items:[{index:1,on:true,label:'Private script',canBackground:true}]};
 }};
 const env={window:{AureumPetTasks:tasks,AureumPageCompanion:{pet:driver}},log,status:{},input:{value:'',focus:noop},element,
  clearRecovery:noop,clearPageRun:noop,clearBacktest:noop,scrollLatest:noop,message:(...args)=>{
    messages.push(args);const row=log.lastElementChild=element('div');row.dataset.role=args[0];
  },AbortController,setTimeout,clearTimeout,working:v=>env.busy=v,activeStop:null,
  busy:false,identityReady:true,disposed:false,careMute:false,live:null,moods:null,chartPage:true,chartAppearanceTurn:noop};
 const ask=runInNewContext(cut(' async function interruptibleRead(',' function runChartTask(')+
  cut(' async function chartScriptAlertsTurn(',' // Script names and input values')+
  cut(' async function ask(q,voiceCheck=null,trendToken=null){',"   if(typeof chartDataTurn==='function'){")+"}return 'fallthrough';}ask",env);
 const button=action=>controls.children.find(n=>n.dataset.salAction===action);
 return {ask,env,button,calls,messages,driver};
}

test('numbers from the background list cannot control local script alerts or vice versa',async()=>{
 const {ask,calls,messages}=fixture();
 await ask('enable script alert 1');
 assert.equal(calls[0].action,'list');
 await ask('disable script alert 1');
 assert.equal(calls[1].revision,'r1');
 await ask('stop background script alert 1');
 assert.equal(calls[2].action,'backgroundList');
 await ask('stop background script alert 1');
 assert.equal(calls[3].action,'stopBackground');
 assert.equal(calls[3].revision,'r1');
 await ask('watch script alert 1 in the background');
 assert.equal(calls[4].action,'list');
 assert.ok(messages.every(m=>!m[2]&&!m[3]&&m[4]));
 assert.ok(messages.filter(m=>m[0]==='assistant').every(m=>m[8].private&&!m[7].includes('Private script')));
});
test('buttons keep the reviewed revision and reject double clicks, session changes and unfinished typing',async()=>{
 const {ask,button,calls,env,driver}=fixture();
 await ask('list my script alerts');
 const b=button('background');
 env.input.value='draft';b.onclick();env.input.value='';
 env.window.AureumPageCompanion.pet={};b.onclick();
 env.window.AureumPageCompanion.pet=driver;
 assert.equal(calls.length,1);
 b.onclick();b.onclick();
 assert.equal(calls.length,2);
 assert.equal(calls[1].revision,'r1');
 assert.equal(calls[1].action,'background');
});
test('a pending script alert confirmation expires without retrying',async()=>{
 const {ask,env,driver,messages}=fixture();
 await ask('list my script alerts');
 let fire,signal,writes=0;
 env.setTimeout=f=>{fire=f;};
 driver.chartScriptAlerts=(cmd,s)=>{writes++;signal=s;return new Promise(()=>{});};
 const turn=ask('watch script alert 1 in the background');
 fire();await turn;
 assert.ok(signal.aborted);
 assert.equal(writes,1);
 assert.equal(env.busy,false);
 assert.match(messages.at(-1)[1],/verify/);
});
test('typed alert sound updates stay distinct from chart, account and regular alert commands',async()=>{
 const {ask,calls}=fixture();
 await ask('turn chart alert sound off');
 assert.equal(calls[0].action,'sound');
 assert.equal(calls[0].on,false);
 for(const q of ['list my chart scripts','list my condition alerts','paper buy','edit script 2'])
  assert.equal(await ask(q),'fallthrough',q);
 assert.equal(calls.length,1);
});
