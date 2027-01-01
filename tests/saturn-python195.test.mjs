import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/cp-scripts.js',import.meta.url),'utf8');
const id='saved195';
const bars=()=>Array.from({length:4},(_,i)=>({time:1700000000+i*60,open:10,high:20,low:7,close:11+i,volume:40+i}));
function fixture(){
 const jobs=[],events=[];
 const script={id,name:'Saved',lang:'python',at:1234,code:'INPUTS = {"Length": 5}\ndef indicator(bars):\n    pass',osc:true};
 const localStorage={getItem:()=>JSON.stringify([script])};
 const window={localStorage,CPPY:{run(code,input,mode){return new Promise((resolve,reject)=>jobs.push({code,input,mode,resolve,reject}));}},
  dispatchEvent:e=>events.push(e)};
 runInNewContext(source,{window,localStorage,CustomEvent:class {constructor(name,{detail}){this.name=name;this.detail=detail;}}});
 const api=window.CPS;
 api.setWho('member');api.setAccount('member','Member');
 return {api,jobs,events,window};
}
const plot=(values,overlay=true)=>({overlay,plots:[{title:'test',values}]});
test('Python preparation and chart rendering share a single job and the worker determines pane placement',async()=>{
 const {api,jobs,events}=fixture(),B=bars();
 assert.equal(api.calc(B,id).length,0);
 const a=api.preparePython(B,id),b=api.preparePython(bars(),id);
 assert.equal(jobs.length,1);
 assert.equal(jobs[0].mode,'indicator');
 assert.equal(jobs[0].input[2].volume,42);
 jobs[0].resolve(plot([null,1,2,3]));
 assert.equal((await a).osc,false);
 assert.equal((await b).osc,false);
 assert.equal(api.calc(bars(),id)[0].v[2],2);
 assert.equal((await api.preparePython(B,id)).osc,false);
 assert.equal(jobs.length,1);
 assert.equal(events.length,1);
 assert.equal(api.pyStamp(),1);
});
test('overlapping timestamps never share changed OHLC, time, volume, input overrides or edited source',async()=>{
 const {api,jobs}=fixture();
 const base=api.preparePython(bars(),id);
 const variants=['open','high','low','close','time','volume'].map(k=>{const B=bars();B[1][k]+=1;return B;});
 const calls=variants.map(B=>api.preparePython(B,id));
 const custom=api.preparePython(bars(),id,{Length:8});
 assert.equal(jobs.length,8);
 assert.match(jobs.at(-1).code,/Length": 8/);
 for(let i=jobs.length-1;i>=0;i--)jobs[i].resolve(plot([null,i,0,0],false));
 for(const result of await Promise.all([base,...calls,custom]))assert.equal(result.osc,true);
 assert.equal(api.calc(bars(),id)[0].v[1],0);
 for(const [i,B] of variants.entries())assert.equal(api.calc(B,id)[0].v[1],i+1);
 assert.equal(api.calc(bars(),id,{Length:8})[0].v[1],7);
 api.get(id).code+='\n# edited';
 const fresh=api.preparePython(bars(),id);
 assert.equal(jobs.length,9);
 jobs.at(-1).resolve({plots:[{values:[1,2,3,4]}]});
 assert.equal((await fresh).osc,true);
});
test('a previous member cannot publish late results or errors to the current chart',async()=>{
 for(const change of [api=>api.setWho('someone'),api=>api.setAccount('someone','Other')]){
  const {api,jobs,events}=fixture();
  const old=api.preparePython(bars(),id);
  change(api);
  const current=api.preparePython(bars(),id);
  assert.equal(jobs.length,2);
  jobs[0].reject(Error('private error'));
  await assert.rejects(old,/changed/);
  assert.equal(events.length,0);
  assert.equal(api.pyError(id),'');
  jobs[1].resolve(plot([9,9,9,9]));
  await current;
  assert.equal(api.calc(bars(),id)[0].v[1],9);
  assert.equal(events.length,1);
 }
});
test('failed or unusable results reject preparation without resubmitting the same work',async()=>{
 for(const response of [null,{},plot([null,null,null,null]),plot([1]),plot([1,2,3,NaN]),plot([1,Infinity,2,3])]){
  const {api,jobs}=fixture();
  const pending=api.preparePython(bars(),id);
  if(response===null)jobs[0].reject(Error('worker failed'));else jobs[0].resolve(response);
  await assert.rejects(pending,/no usable plot/);
  await assert.rejects(api.preparePython(bars(),id));
  api.calc(bars(),id);
  assert.equal(jobs.length,1);
 }
});
test('changes to a pending input, candle or script invalidate the answer',async()=>{
 for(const change of [(api,B,input)=>input.Length++,(_,B)=>B[1].high++,api=>api.get(id).code+=' ']){
  const {api,jobs}=fixture(),B=bars(),input={Length:6};
  const pending=api.preparePython(B,id,input);
  change(api,B,input);
  jobs[0].resolve(plot([1,2,3,4]));
  await assert.rejects(pending,/changed/);
 }
});
test('missing runner and synchronous failures do not leave orphaned requests',async()=>{
 const {api,window}=fixture();
 delete window.CPPY;
 await assert.rejects(api.preparePython(bars(),id),/did not load/);
 let calls=0;
 window.CPPY={run(){calls++;throw Error('runner unavailable');}};
 await assert.rejects(api.preparePython(bars(),id));
 assert.equal(api.pyError(id),'runner unavailable');
 assert.equal(api.calc(bars(),id).error,'runner unavailable');
 assert.equal(calls,1);
});
