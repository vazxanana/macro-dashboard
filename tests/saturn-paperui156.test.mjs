import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
function section(start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i);
 assert.ok(i>=0&&j>i);
 return source.slice(i,j);
}
function fixture(){
 const calls=[],messages=[],buttons=[];
 function element(tag,cls,text){
  const attrs={};
  const node={tag,text,style:{},dataset:{},isConnected:true,setAttribute:(k,v)=>attrs[k]=v,getAttribute:k=>attrs[k],append(){}};
  if(tag==='button')buttons.push(node);
  return node;
 }
 const noop=()=>{};
 const env={window:{AureumPetTasks:tasks,msPaperCommand:cmd=>{
   calls.push(cmd);
   return {ok:true,revision:'r1',text:'private',draft:{mk:'xau',side:'buy',stop:1},orders:[{id:15,mk:'es',side:'sell',price:42}]};
 }},log:{querySelector:()=>null,lastElementChild:{isConnected:true,dataset:{role:'assistant'},append:noop}},status:{},input:{value:'',focus:noop},element,
  clearRecovery:noop,clearPageRun:noop,clearBacktest:noop,scrollLatest:noop,message:(...args)=>messages.push(args),
  busy:false,identityReady:true,disposed:false,careMute:false,live:null,moods:null,chartPage:true};
 const ask=runInNewContext(section(' function chartPaperTurn(',' async function chartDataTurn(')+
  section(' async function ask(q,voiceCheck=null,trendToken=null){',"  if(!voiceCheck&&!trendToken&&typeof chartPage!=='undefined'&&chartPage&&typeof chartAppearanceTurn")+ "return 'fallthrough';} ask",env);
 return {env,calls,messages,ask,btn:action=>buttons.find(b=>b.dataset.paperAction===action)};
}
test('paper commands terminate before broker routing and keep order details transient',async()=>{
 const {ask,calls,messages,btn}=fixture();
 await ask('paper buy stop 95 target 110');
 assert.equal(calls[0].action,'draft');
 assert.ok(messages.every(m=>m[2]===false&&m[3]===false&&m[4]===true));
 assert.equal(messages[1][8].private,true);
 btn('place').onclick();
 assert.equal(calls[1].action,'place');
 assert.equal(calls[1].revision,'r1');
 assert.equal(await ask('show demo orders'),'fallthrough');
});
test('ticket buttons reject obsolete sessions, typed input and stale controls',async()=>{
 const {ask,env,calls,btn}=fixture();
 await ask('show paper account');
 const b=btn('cancel');
 for(const field of ['busy','disposed','identityReady']){
  env[field]=!env[field];b.onclick();env[field]=!env[field];
 }
 env.input.value='keep';b.onclick();env.input.value='';
 b.isConnected=false;b.onclick();b.isConnected=true;
 assert.equal(calls.length,1);
 b.onclick();
 assert.equal(calls[1].id,15);
 assert.equal(calls[1].revision,'r1');
 env.window.msPaperCommand=()=>assert.fail('wrong account');
 b.onclick();
 assert.equal(calls.length,2);
});
test('ambiguous draft, chained command and other confirmation contexts never place an order',async()=>{
 const {ask,calls}=fixture();
 for(const args of [['paper buy ES'],['paper sell then buy'],['place paper order',{}],['place paper order',null,{}]])
  assert.equal(await ask(...args),undefined);
 assert.equal(calls.length,0);
});
test('paper risk, ATR and R units are unambiguous and bounded',()=>{
 const parse=tasks.chartPaperIntent;
 for(const [q,field,value] of [['set paper risk to 0.25%','risk',0.25],['set paper target to none','tgtR',0],['set paper stop to 1.5 ATR','stopAtr',1.5],['set paper default target to 3R','tgtR',3]])
  assert.deepEqual(parse(q),{action:'configure',field,value});
 for(const q of ['set paper target to 3','set paper risk to 3%','set paper stop to 2%','set paper risk to 1% then buy'])assert.equal(parse(q).action,'invalid');
});
