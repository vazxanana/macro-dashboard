import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../assets/saturn-control.js',import.meta.url),'utf8');
function fixture(){
  const end=Date.UTC(2026,0,9)/1000,waits=[],buttons=new Map();
  const state={act:0,k:'xau',tf:'1h',bars:1000,from:700,to:868,fromTime:end-7*86400,toTime:end,lastTime:end,sec:3600};
  let time=end*1000,reads=0;
  const hands={state:()=>{reads++;return {...state};},close(){}};
  const env={page:{hands},doc:{querySelector:id=>buttons.get(id)}};
  const ctx={Date:class extends Date{static now(){return time;}},
    setTimeout(fn,ms){time+=ms;waits.push(ms);ctx.onWait?.(ms);fn();}};
  runInNewContext(src,ctx);
  buttons.set('#cp-ranges [data-d="7"]',{click(){state.range=7;}});
  return {ctx,state,hands,buttons,env,waits,reads:()=>reads,run:(...a)=>ctx.AureumSaturnControl.perform(a,env)};
}
test('a zoom reads width from one coherent state per poll',async()=>{
  const f=fixture();
  f.hands.zoom=()=>{f.state.from+=30;return true;};
  assert.match((await f.run({a:'zoom',in:true,f:2})).text,/138 candles/);
  assert.equal(f.reads(),3);
  assert.deepEqual(f.waits,[]);
});
test('settled ranges can finish early but left-edge and incomplete history wait',async()=>{
  for(const extra of [{},{from:10},{hole:[1,10]}]){
    const f=fixture();Object.assign(f.state,extra);
    assert.ok((await f.run({a:'range',d:7})).ok);
    assert.deepEqual(f.waits,Object.keys(extra).length?[350,350]:[32]);
  }
});
test('chart replacement during either range wait stops the subsequent control',async()=>{
  for(const from of [700,10]){
    const f=fixture();f.state.from=from;
    f.ctx.onWait=()=>{f.state.k='eurusd';};
    const r=await f.run({a:'range',d:7},{a:'auto'});
    assert.match(r.text,/chart changed.*Skipped 1 remaining/s);
    assert.equal(f.waits.length,1);
  }
});
test('the date adapter can confirm immediately or on the first delayed paint',async()=>{
  for(const delayed of [true,false]){
    const f=fixture(),time=f.state.toTime;
    f.hands.fill=async()=>true;f.hands.goDate=async()=>({time});
    if(delayed)f.state.toTime-=3600;
    f.ctx.onWait=()=>{f.state.toTime=time;};
    assert.ok((await f.run({a:'date',d:'2026-01-09'})).ok);
    assert.deepEqual(f.waits,delayed?[16]:[]);
  }
});
test('an absent or disabled range button never enters the confirmation loop',async()=>{
  for(const button of [null,{disabled:true,click(){throw Error('disabled');}}]){
    const f=fixture();
    f.buttons.set('#cp-ranges [data-d="7"]',button);
    assert.match((await f.run({a:'range',d:7})).text,/unavailable/);
    assert.deepEqual(f.waits,[]);
  }
});
