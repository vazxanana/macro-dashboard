import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const source=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('  function petDriver(){'),source.indexOf('  // what assets/saturn-control.js reads'))+';petDriver().chartScripts';
function fixture(){
 const S={act:0,n:1,cells:[{k:'nq',tf:'1m'}],ind:[]};
 const c={i:0,key:'nq|1m',studyKey:'nq|1m',token:1,bars:[{time:1,close:100}]};
 const list=[{id:'sc01',name:'Wave',code:'secret',lang:'pine'},{id:'sc02',name:'Volume',code:'abc',lang:'mql',osc:true}];
 let editor=false;
 const fields=[
  {k:'n',label:'Length',kind:'int',def:14,min:2,max:50,step:2},
  {k:'on',label:'Visible',kind:'bool',def:true},
  {k:'mode',kind:'string',options:['Fast','Slow'],def:'Fast'},
  {k:'locked',kind:'float',def:0,active:false},
  {k:'line',kind:'color',def:'#000000'},
  {k:'text',kind:'string',def:'hello'}
 ];
 const P={list:()=>list,get:id=>list.find(q=>q.id===id),del:id=>list.splice(list.findIndex(q=>q.id===id),1),
  isOpen:()=>editor,inputs:()=>fields,paneOf:(B,id)=>P.get(id).osc,error:(B,id,inputs)=>inputs?.n===44?'runtime error':null};
 const env={C,S,ACCT_U:'member',VT:false,POP:false,GUEST:false,VIEW:null,CELLS:[c],act:()=>c,
  shown:x=>x.bars,tfOf:()=>({sec:60}),chartPineContext:()=>({market:'nq'}),
  save(){env.writes++;},writes:0,inds(){},legend(){},sessSoon(){},bar(){},$:()=>({}),
  pop:{hidden:true},openInd:(a,i,e)=>{env.opened={i,e};editor=!!e;env.pop.hidden=editor;},farGone:id=>{env.gone=id;},
  window:{CPS:P,MS_SCRIPT:{},msConfirm:async()=>true}};
 const run=runInNewContext(code,env);
 const ask=(action,x={},signal)=>run({action,...x},signal);
 const ok=async(...args)=>{const r=await ask(...args);assert.equal(r.ok,true,r.text);return r;};
 return {S,c,list,fields,env,P,ask,ok};
}
test('script list, exact names, fallback, check, chart selection, show, remove and settings',async()=>{
 const {ok,S,list,env}=fixture();
 list[0].ran='last working';
 const r=await ok('list');
 assert.equal(r.items.length,2);
 assert.equal(r.items[0].index,1);
 assert.doesNotMatch(JSON.stringify(r),/secret/);
 assert.match((await ok('inspect',{name:' wave '})).text,/Length = 14/);
 assert.match((await ok('check',{index:1})).text,/last working/);
 const q=await ok('apply',{index:1,revision:r.revision});
 assert.equal(q.selected,1);
 assert.equal(q.items[0].active,true);
 assert.match(q.text,/last working/);
 assert.equal(S.ind[0].t,'custom');
 S.ind[0].off=true;
 await ok('apply',{name:'WAVE'});
 assert.equal(S.ind.length,1);
 assert.ok(!S.ind[0].off);
 await ok('apply',{index:2});
 assert.equal(S.ind[1].t,'customosc');
 await ok('settings',{index:2});
 assert.equal(env.opened.i,1);
 await ok('remove',{index:2});
 assert.equal(list.length,2);
 assert.equal(S.ind.length,1);
});
test('names cannot pick ambiguous scripts or remove multiple copies',async()=>{
 const {ask,list,S,env}=fixture();
 list[1].name='Wave';
 assert.ok(!(await ask('apply',{name:'Wave'})).ok);
 assert.ok(!(await ask('apply',{index:1,name:'Wave'})).ok);
 S.ind=[1,2].map(()=>({t:'custom',sid:'sc01',p:{}}));
 for(const action of ['remove','apply','input','settings'])assert.ok(!(await ask(action,{index:1})).ok);
 assert.equal(env.writes,0);
});
test('settings reject inactive, unsafe, ambiguous, out-of-range and runtime-invalid inputs',async()=>{
 const {ask,ok,S,env,fields}=fixture();
 await ok('apply',{index:1});
 for(const [field,value] of [['Length',22],['Visible',false],['mode','slow'],['line','#aabbcc'],['text','new']])
  await ok('input',{index:1,field,value});
 assert.deepEqual({...S.ind[0].in},{n:22,on:false,mode:'Slow',line:'#aabbcc',text:'new'});
 const before=env.writes;
 for(const [field,value] of [['Length',0],['n',3],['n',44],['n',99],['n',NaN],['locked',5],['mode','bad'],['on','yes'],['line','bogus'],['text','x'.repeat(257)]])
  assert.ok(!(await ask('input',{index:1,field,value})).ok,field);
 fields.push({label:'Length',k:'other',kind:'int',def:1});
 assert.ok(!(await ask('input',{index:1,field:'length',value:10})).ok);
 assert.equal(env.writes,before);
});
test('pane, engine, candle readiness and runtime limits preserve the original chart',async()=>{
 for(const change of [f=>f.S.ind=Array.from({length:8},()=>({t:'ema',p:{}})),
  f=>f.S.ind=Array.from({length:4},()=>({t:'rsi',p:{}})),f=>f.c.studyKey=null,
  f=>f.env.window.MS_SCRIPT=null,f=>f.P.error=()=> 'bad']){
  const f=fixture();change(f);
  assert.ok(!(await f.ask('apply',{index:2})).ok);
  assert.equal(f.env.writes,0);
 }
});
test('library deletion needs an explicit revision, approval, unchanged account, source and chart',async()=>{
 for(const change of [f=>f.env.ACCT_U='other',f=>f.list[0].code='edited',f=>f.c.token++,f=>f.S.ind.push({t:'ema'}),f=>f.list.reverse()]){
  const f=fixture(),r=await f.ok('list');
  assert.ok(!(await f.ask('delete',{index:1})).ok);
  f.env.window.msConfirm=async()=>{change(f);return true;};
  assert.ok(!(await f.ask('delete',{index:1,revision:r.revision})).ok);
  assert.equal(f.list.length,2);
  assert.equal(f.env.writes,0);
 }
 const {S,ok,env,list}=fixture();
 S.sal=[{s:'sc01'},{s:'sc02'}];
 const {revision}=await ok('apply',{index:1});
 env.window.msConfirm=async()=>false;
 await ok('delete',{index:1,revision});
 assert.equal(list.length,2);
 env.window.msConfirm=async()=>true;
 await ok('delete',{index:1,revision});
 assert.equal(list.length,1);
 assert.equal(S.ind.length,0);
 assert.equal(S.sal[0].s,'sc02');
 assert.equal(env.gone,'sc01');
});
test('abort releases the delete lock without allowing a delayed confirmation',async()=>{
 const {ok,ask,env,list}=fixture();
 const {revision}=await ok('list'),ctl=new AbortController();
 let done;
 env.window.msConfirm=()=>new Promise(resolve=>{done=resolve;});
 const pending=ask('delete',{index:1,revision},ctl.signal);
 ctl.abort();
 assert.ok(!(await pending).ok);
 await ok('list');
 done(true);
 assert.equal(list.length,2);
});
test('editor opens the right source without discarding current work',async()=>{
 for(const action of ['new','edit']){
  const {ok,env,ask}=fixture();
  await ok(action,action==='new'?{}:{index:1});
  assert.equal(env.opened.e.sid,action==='edit'?'sc01':undefined);
  assert.ok(!(await ask('new')).ok);
 }
});
test('only the active signed-in private workspace can see the library',async()=>{
 for(const changes of [{ACCT_U:''},{GUEST:true},{POP:true},{VT:true},{VIEW:{}}]){
  const {ask,env}=fixture();
  Object.assign(env,changes);
  assert.ok(!(await ask('list')).ok);
 }
});
