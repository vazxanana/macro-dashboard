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
    if(child.dataset.scriptButtons)controls=child;
   },remove(){this.isConnected=false;for(const c of this.children)c.isConnected=false;controls=null;}};
 }
 const noop=()=>{},log={querySelector:()=>controls};
 const driver={chartScripts:async(cmd,signal)=>{
  calls.push(cmd);
  return {ok:true,text:'private',revision:'r1',selected:cmd.index,items:[{index:1,lang:'pine',name:'Private lines',active:false}]};
 }};
 const env={window:{AureumPetTasks:tasks,AureumPageCompanion:{pet:driver}},log,status:{},input:{value:'',focus:noop},element,
  clearRecovery:noop,clearPageRun:noop,clearBacktest:noop,scrollLatest:noop,message:(...args)=>{
    messages.push(args);const row=log.lastElementChild=element('div');row.dataset.role=args[0];
  },AbortController,setTimeout,clearTimeout,working:v=>env.busy=v,activeStop:null,
  busy:false,identityReady:true,disposed:false,careMute:false,live:null,moods:null,chartPage:true,chartAppearanceTurn:noop};
 const ask=runInNewContext(cut(' async function interruptibleRead(',' function runChartTask(')+
  cut(' async function chartScriptsTurn(',' // An alert number belongs')+
  cut(' async function ask(q,voiceCheck=null,trendToken=null){',"   if(typeof chartDataTurn==='function'){")+"}return 'fallthrough';}ask",env);
 const button=action=>controls.children.find(n=>n.dataset.scriptAction===action);
 return {ask,env,button,calls,messages,driver};
}

test('private library and inputs stay local and out of speech and history',async()=>{
 const {ask,calls,messages}=fixture();
 await ask('list my chart scripts');
 await ask('set script 1 input Length to 14');
 assert.deepEqual(calls.map(c=>c.action),['list','input']);
 assert.equal(calls[1].revision,'r1');
 assert.equal(calls[1].value,14);
 assert.ok(messages.every(m=>!m[2]&&!m[3]&&m[4]));
 assert.ok(messages.filter(m=>m[0]==='assistant').every(m=>m[8].private&&!/Private lines/i.test(m[7])));
 assert.ok(!messages.some(m=>m[1].includes('14')));
});
test('direct deletion first inspects, then passes the reviewed version once',async()=>{
 const {ask,button,calls,env}=fixture();
 await ask('delete saved script 1');
 assert.equal(calls[0].action,'inspect');
 const remove=button('delete');
 env.input.value='unfinished';remove.onclick();env.input.value='';
 assert.equal(calls.length,1);
 remove.onclick();remove.onclick();
 assert.deepEqual(calls.map(x=>x.action),['inspect','delete']);
 assert.equal(calls[1].revision,'r1');
 assert.equal(calls[1].index,1);
});
test('stale or replaced chart controls cannot edit scripts',async()=>{
 const {ask,button,calls,env,driver}=fixture();
 await ask('inspect script 1');
 const apply=button('apply');
 env.window.AureumPageCompanion.pet={};apply.onclick();
 env.window.AureumPageCompanion.pet=driver;
 env.identityReady=false;apply.onclick();env.identityReady=true;
 await ask('list my chart scripts');
 apply.onclick();
 assert.deepEqual(calls.map(c=>c.action),['inspect','list']);
});
test('script timeout aborts the pending driver and returns control without replaying edits',async()=>{
 const {ask,env,driver,messages}=fixture();
 let fire,signal,writes=0;
 env.setTimeout=f=>{fire=f;};
 driver.chartScripts=(cmd,s)=>{writes++;signal=s;return new Promise(()=>{});};
 const turn=ask('apply script 1');
 fire();await turn;
 assert.ok(signal.aborted);
 assert.equal(writes,1);
 assert.equal(env.busy,false);
 assert.match(messages.at(-1)[1],/verify/);
});
test('chart scripts distinguish library operations from indicator recipes, alerts and trades',async()=>{
 const {ask,calls}=fixture();
 for(const q of ['alert me when RSI crosses 50','paper buy','open trade panel','list my chart indicators','add custom indicator that plots EMA 20'])
  assert.equal(await ask(q),'fallthrough',q);
 await ask('delete script 1');
 assert.equal(calls.length,0);
});

test('if browser storage rejects deletion, the saved copy and its in-memory entry stay intact',()=>{
 const record={name:'London',id:'abcd',lang:'pine',code:'indicator("test")'};
 const data=new Map([['ms-scripts-owner',JSON.stringify([record])]]);
 let fail=true;
 const env={localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>{if(fail)throw Error('blocked');data.set(k,v);}}};
 env.window=env;
 runInNewContext(readFileSync(new URL('../assets/cp-scripts.js',import.meta.url),'utf8'),env);
 env.CPS.setWho('owner');
 assert.equal(env.CPS.get('abcd').name,'London');
 assert.equal(env.CPS.del('abcd',true),false);
 assert.equal(env.CPS.get('abcd').name,'London');
 assert.equal(JSON.parse(data.get('ms-scripts-owner')).length,1);
 fail=false;
 assert.equal(env.CPS.del('abcd',true),true);
 assert.equal(env.CPS.get('abcd'),null);
 assert.equal(JSON.parse(data.get('ms-scripts-owner')).length,0);
});
