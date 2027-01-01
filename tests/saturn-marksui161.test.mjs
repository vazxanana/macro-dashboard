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
  return {tag,text,style:{},children:[],dataset:{},isConnected:true,setAttribute(){},replaceChildren(){for(const c of this.children)c.isConnected=false;this.children=[];},
   append(child){
    child.parentElement=this;this.children.push(child);
    if(child.dataset.marksButtons)controls=child;
   },remove(){this.isConnected=false;for(const c of this.children)c.isConnected=false;controls=null;}};
 }
 const noop=()=>{},log={querySelector:()=>controls};
 const driver={chartMarks:async(cmd,signal)=>{
  calls.push(cmd);
  return {ok:true,summary:'private',revision:'r1',items:[1,2,3,4].map(index=>({index,label:'Mark '+index,removable:index!==1}))};
 }};
 const env={petWorld:{},window:{AureumPetTasks:{...tasks,chartLocalMarks:()=>[]},AureumPageCompanion:{pet:driver}},log,status:{},input:{value:'',focus:noop},element,
  clearRecovery:noop,clearPageRun:noop,clearBacktest:noop,scrollLatest:noop,message:(...args)=>{
    messages.push(args);const row=log.lastElementChild=element('div');row.dataset.role=args[0];
  },AbortController,setTimeout,clearTimeout,working:v=>env.busy=v,activeStop:null,
  busy:false,identityReady:true,disposed:false,careMute:false,live:null,moods:null,chartPage:true,chartAppearanceTurn:noop};
 const ask=runInNewContext(cut(' async function interruptibleRead(',' function runChartTask(')+
  cut(' async function chartMarksTurn(',' async function chartDesktopTurn(')+
  cut(' async function ask(q,voiceCheck=null,trendToken=null){',"   if(typeof chartDataTurn==='function'){")+"}return 'fallthrough';}ask",env);
 const button=action=>controls.children.find(n=>n.dataset.marksAction===action);
 return {ask,env,button,calls,messages,driver};
}


test('select and remove carry exact saved revision, protect drafts and reject repeated clicks',async()=>{
 const {ask,calls,button,env,messages}=fixture();
 await ask('manage Saturn drawings');
 const remove=button('remove');
 assert.equal(remove.dataset.marksIndex,'2');
 env.input.value='draft';remove.onclick();env.input.value='';
 assert.equal(calls.length,1);
 await button('focus').onclick();
 assert.equal(calls[1].index,1);
 const current=button('remove');
 await Promise.all([remove.onclick(),current.onclick(),current.onclick()]);
 assert.equal(calls.length,3);
 assert.equal(calls[2].revision,'r1');
 assert.equal(calls[2].index,2);
 assert.equal(calls[2].action,'remove');
 assert.ok(messages.every(m=>!m[2]&&!m[3]&&m[4]));
 assert.equal(messages.at(-1)[8].private,true);
});
test('page changes keep indices stable and session removal never deletes saved marks',async()=>{
 const {ask,calls,button,env,messages}=fixture();
 let removed=0;
 env.window.AureumPetTasks.chartLocalMarks=()=>[{index:1,label:'Box',remove:()=>{removed++;return {ok:true,text:'Removed'};}}];
 await ask('manage Saturn drawings');
 assert.match(messages.at(-1)[1],/1 session drawing/);
 button('next').onclick();
 assert.equal(button('focus').dataset.marksIndex,'4');
 assert.equal(calls.length,1);
 await button('local').onclick();
 assert.equal(removed,1);
 assert.equal(calls[1].action,'status');
});
test('failures stop working state, with refresh and no destructive actions',async()=>{
 const {ask,driver,env,button}=fixture();
 driver.chartMarks=async()=>{throw Error('offline');};
 await ask('manage Saturn drawings');
 assert.equal(env.busy,false);
 assert.equal(button('remove'),undefined);
 assert.ok(button('status'));
});
test('other chart commands stay out of the saved drawing manager',async()=>{
 const {ask,calls}=fixture();
 for(const q of ['clear Saturn marks','open trade panel','cancel order','draw trade idea then plot fibonacci'])
  assert.equal(await ask(q),'fallthrough',q);
 assert.equal(calls.length,0);
});
