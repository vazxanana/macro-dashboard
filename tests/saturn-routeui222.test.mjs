import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const code=cut(' function chartRoutineStore(',' // Only explicit defaults')+
 'let handoffGeneration=0,handoffEdits=null;\n'+cut(' async function carryOn(','  if(!fresh()||!Array.isArray(left?.steps)')+'}\n({carryOn,routedChartRoutine,chartRoutines})';
const q='open Gold 1h and run chart routine London';
function fixture(){
 const db=new Map(),calls=[];
 let pending=null;
 const env={window:{AureumPetTasks:tasks},chartPage:true,disposed:false,identityReady:true,
  document:{hidden:false,querySelector:()=>null},localOnly:{checked:false},busy:false,input:{value:''},
  who:{u:'test'},status:{},carryKey:'pending',sessionStorage:{getItem:()=>pending,removeItem(){pending=null;}},
  localStorage:{getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)},
  chartMarkupTurn:(...args)=>calls.push(args)};
 const {carryOn,routedChartRoutine,chartRoutines}=runInNewContext(code,env);
 const ask=text=>chartRoutines.handle(text,tasks.chartRoutineIntent);
 ask('save chart routine London: add EMA 20 then draw a blue box');
 const {signature}=routedChartRoutine(q,tasks);
 const handoff={at:Date.now(),steps:[{do:'chartMarkup',text:q,routine:signature}],target:{market:'xau',frame:'1h'}};
 return {ask,calls,db,env,handoff,carryOn,send:()=>{pending=JSON.stringify(handoff);return carryOn();}};
}
test('a saved routine is revalidated at arrival and consumed once',async()=>{
 const p=fixture();
 await p.send();
 assert.equal(p.calls.length,1);
 const [,plan,arrival,route]=p.calls[0];
 assert.equal(plan.market,'xau');assert.equal(plan.frame,'1h');
 assert.equal(plan.steps[1].drawing,'draw a blue box');
 assert.ok(arrival.current()&&route.current());
 await p.carryOn();assert.equal(p.calls.length,1);assert.equal(arrival.current(),false);
 p.ask('forget chart routine London');
 assert.equal(route.current(),false);
});
test('stale or redirected routine handoffs never begin execution',async()=>{
 for(const mode of ['changed','account','forgot','target','redirect','missing','expired','draft']){
  const p=fixture(),item=p.handoff.steps[0];
  if(mode==='changed')p.ask('update chart routine London: draw a red box');
  if(mode==='account')p.db.set('ms-acct','{"u":"other"}');
  if(mode==='forgot')p.ask('forget chart routine London');
  if(mode==='target')p.handoff.target.frame='4h';
  if(mode==='redirect'){p.handoff.target.frame='4h';item.text=q.replace('1h','4h');}
  if(mode==='missing')delete item.routine;
  if(mode==='expired')p.handoff.at-=120001;
  if(mode==='draft')p.env.input.value='still typing';
  await p.send();
  assert.equal(p.calls.length,0,mode);
 }
});
