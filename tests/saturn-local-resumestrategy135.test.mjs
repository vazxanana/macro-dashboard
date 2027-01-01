import {test} from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

const start=Date.UTC(2026,11,30,12);
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const stall=()=>new Promise(()=>{});
function fixture(){
 let memory={},now=start,reads=0,writes=0,replay=false;
 const st={market:'xau',frame:'1h',activeChart:1,ready:true};
 const providers={
  companionList:()=>({files:[{id:'f',name:'private-file-name.md',indexed:true}]}),
  companionText:()=>({id:'f',text:'Gold, 1h.\n- Buy when the candle closes bullish.'}),
  candles:()=>[{time:start/1000-3600,open:10,close:9,low:8,high:11}]
 };
 const env={now:()=>now,load:()=>structuredClone(memory),save:m=>{memory=structuredClone(m);writes++;},
  chartState:()=>st,drawingChart:()=>({replay:()=>replay}),candles:()=>{reads++;return providers.candles();}};
 const say=q=>S.turn(q,env,r=>{reads++;return providers[r.action]();})?.run();
 async function stop(q){
  const pending=say(q);await flush();
  assert.ok(S.interrupt(env));
  assert.match((await pending).text,/Stopped the strategy review/);
 }
 return {env,st,say,providers,stop,advance:n=>now+=n,play:()=>replay=true,io:()=>[reads,writes]};
}
async function interrupted(){
 const p=fixture();
 await p.say('read my strategy');await p.say('approve the rules');
 assert.match((await p.say('check my strategy')).text,/NOT MET/);
 p.providers.candles=stall;
 await p.stop('check again');
 return p;
}
const status='Where did we stop in my strategy?',last='Show my last strategy check';
test('status and prior measured result are read-only, with no document excerpts or calls',async()=>{
 const p=await interrupted(),io=p.io();
 assert.ok(S.hasFollowup(status,p.env));
 assert.match((await p.say(status)).text,/waiting for strategy candles[\s\S]*Still waiting when stopped.*1h/);
 const r=await p.say(last);
 assert.match(r.text,/Recorded results only[\s\S]*Rule 1.*NOT MET/);
 assert.doesNotMatch(r.text,/private-file-name|Buy when/);
 assert.equal(r.view,null);
 assert.deepEqual(p.io(),io);
});
test('a stopped file search and a stopped document read have different explanations',async()=>{
 for(const [action,pattern] of [['companionList',/searching your Library/],['companionText',/reading the strategy document/]]){
  const p=fixture();p.providers[action]=stall;
  await p.stop('read my strategy');
  const io=p.io();
  assert.match((await p.say('explain the stopped strategy review')).text,pattern);
  assert.equal((await p.say(last)).ok,false);
  assert.deepEqual(p.io(),io);
 }
});
test('reviewing old results cannot extend the five minute limit',async()=>{
 const p=await interrupted();p.advance(299999);
 assert.ok((await p.say(last)).ok);
 p.advance(1);
 assert.equal((await p.say(last)).ok,false);
 assert.equal((await p.say(status)).ok,false);
});
for(const reason of ['panel','approval','release','replay'])test('hide old strategy check after '+reason,async()=>{
 const p=await interrupted();
 if(reason==='panel')p.st.activeChart=2;
 if(reason==='approval')p.env.save({});
 if(reason==='release')S.release(p.env);
 if(reason==='replay')p.play();
 const r=await p.say(last);
 assert.equal(r.ok,false);assert.doesNotMatch(r.text,/Rule 1|NOT MET/);
});
test('unscoped or mixed requests never trigger an interruption report',async()=>{
 const p=await interrupted();
 for(const q of ['what happened','resume','where did we stop','show my last strategy check and draw it'])
  assert.equal(S.hasFollowup(q,p.env),false);
});
