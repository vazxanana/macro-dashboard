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
    if(child.dataset.desktopButtons)controls=child;
   },remove(){this.isConnected=false;for(const c of this.children)c.isConnected=false;controls=null;}};
 }
 const noop=()=>{},log={querySelector:()=>controls};
 const driver={chartDesktop:async(cmd,signal)=>{
  calls.push(cmd);
  return {ok:true,text:'private',revision:'r1',columns:[50,50],rows:[50,50],sidebar:308,readout:false};
 }};
 const env={window:{AureumPetTasks:tasks,AureumPageCompanion:{pet:driver}},log,status:{},input:{value:'',focus:noop},element,
  clearRecovery:noop,clearPageRun:noop,clearBacktest:noop,scrollLatest:noop,message:(...args)=>{
    messages.push(args);const row=log.lastElementChild=element('div');row.dataset.role=args[0];
  },AbortController,setTimeout,clearTimeout,working:v=>env.busy=v,activeStop:null,
  busy:false,identityReady:true,disposed:false,careMute:false,live:null,moods:null,chartPage:true,chartAppearanceTurn:noop};
 const ask=runInNewContext(cut(' async function interruptibleRead(',' function runChartTask(')+
  cut(' async function chartDesktopTurn(',' // The list on the chart and the list stored')+
  cut(' async function ask(q,voiceCheck=null,trendToken=null){',"   if(typeof chartDataTurn==='function'){")+"}return 'fallthrough';}ask",env);
 const button=action=>controls.children.find(n=>n.dataset.desktopAction===action);
 return {ask,env,button,calls,messages,driver};
}

test('desktop buttons apply to the reviewed grid only, preserving unsent drafts',async()=>{
 const {ask,calls,button,env}=fixture();
 await ask('show chart panel sizes');
 const size=button('size');
 env.input.value='draft';size.onclick();env.input.value='';
 assert.equal(calls.length,1);
 size.onclick();size.onclick();
 assert.equal(calls.length,2);
 assert.equal(calls[1].axis,'column');
 assert.equal(calls[1].value,40);
 assert.equal(calls[1].revision,'r1');
});
test('watchlist navigation does not echo a private market or add it to saved chat',async()=>{
 const {ask,messages,calls}=fixture();
 await ask('next watchlist market');
 assert.equal(calls[0].value,1);
 assert.ok(messages.every(m=>!m[2]&&!m[3]&&m[4]));
 assert.equal(messages.at(-1)[8].private,true);
 assert.ok(!messages.at(-1)[7].includes('private'));
});
test('ordinary watchlist and demo commands remain separate from sizing and navigation',async()=>{
 const {ask,calls}=fixture();
 for(const q of ['list my watchlists','open trade panel','cancel order','list my script alerts'])
  assert.equal(await ask(q),'fallthrough',q);
 await ask('turn on price readout');
 assert.equal(calls.length,1);
 assert.equal(calls[0].on,true);
});
