import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const control=createRequire(import.meta.url)('../assets/saturn-control.js');
const date={a:'date',d:'2025-03-03'};
function fixture(){
 const state={act:0,k:'nas100',tf:'1h',bars:100,sec:3600,from:0,to:60,replay:null},calls=[];
 const hands={state:()=>({...state}),fill:async()=>true,goDate:async d=>{calls.push(d);return {time:Date.parse(d)/1000}},zoom:()=>{calls.push('zoom');return false}};
 const env={page:{hands,pet:{do:async()=>calls.push('replay')}},doc:{querySelector:()=>null}};
 return {hands,state,calls,env,run:(...actions)=>control.perform(actions,env)};
}
for(const [field,value] of Object.entries({act:1,k:'xau',tf:'4h',replay:{start:5}})){
 test('date navigation and later controls stop when '+field+' changes during fill',async()=>{
  const f=fixture();f.hands.fill=async()=>{f.state[field]=value;return false};
  const r=await f.run(date,{a:'zoom',f:2});
  assert.equal(r.ok,false);assert.match(r.text,/chart changed/);assert.deepEqual(f.calls,[]);
 });
}
test('date lookup can still find a loaded candle after an incomplete fill',async()=>{
 const f=fixture();f.hands.fill=async()=>false;
 assert.equal((await f.run(date)).ok,true);assert.deepEqual(f.calls,[date.d]);
});
test('same market and interval on a replacement feed do not authorize a date move',async()=>{
 const f=fixture();let generation=0;
 f.hands.navigationGuard=()=>{const id=generation;return ()=>id===generation};
 f.hands.fill=async()=>{generation++;return true};
 assert.equal((await f.run(date)).ok,false);assert.deepEqual(f.calls,[]);
});
test('replay never starts in a newly focused panel',async()=>{
 const f=fixture();f.hands.fill=async()=>{f.state.act=2;return true};
 assert.equal((await f.run({a:'rpstart',days:3})).ok,false);assert.deepEqual(f.calls,[]);
});
test('a selected month cannot carry over to the next panel or command',async()=>{
 const f=fixture();f.hands.span=async()=>{f.state.act=1;return false};
 const r=await f.run({a:'span',from:1,to:2,name:'March'},date);
 assert.match(r.text,/chart changed/);assert.deepEqual(f.calls,[]);
});
const src=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const native=src.slice(src.indexOf('function navigationGuard()'),src.indexOf('window.AureumPageCompanion=Object.freeze({'));
for(const change of ['token','replay','market','stable']){
 test('native span checks the original feed after loading history: '+change,async()=>{
  const calls=[],now=Date.now()/1000,start=now-10*86400;
  const c={token:1,i:0,replay:null,bars:[{time:now-1}],chart:{timeScale:()=>({setVisibleLogicalRange:()=>calls.push('move')})},series:{priceScale:()=>({applyOptions:()=>calls.push('scale')})}};
  const S={act:0,cells:[{k:'nas100',tf:'1h'}]};
  const H=runInNewContext(native+';HANDS',{S,CELLS:[c],built:()=>false,shown:v=>v.bars,tfOf:()=>({id:'1h',sec:3600}),C:{CRYPTO:new Set()},bars:async()=>{
    if(change==='token')c.token++;
    if(change==='replay')c.replay={};
    if(change==='market')S.cells[0].k='xau';
    return [];
  }});
  assert.equal(await H.span(start,now+2),change==='stable');
  assert.deepEqual(calls,change==='stable'?['move','scale']:[]);
 });
}
