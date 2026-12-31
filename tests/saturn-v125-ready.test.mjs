import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
async function quickSession(t,options={}){
 const p=await talk35(false,{frameSize:320,speechChart:options.chartState,...options});t.after(()=>p.live.dispose());
 return p;
}
async function savedSession(t){
 const storage=new Map(),played=[];
 const state={ready:true,busy:false,selected:null};
 let poll,loads=0,resolve,reject;const pending=new Promise((yes,no)=>{resolve=yes;reject=no;});
 const player={quiet(){},wake(){},aloud(text,done){played.push([state.selected,text]);done(true);return true;},
  natural:{choose(id){if(!state.ready)return false;state.selected=id;return true;},state:()=>state,
   whenLoaded:()=>pending,saved:async()=>true,restore(){loads++;state.busy=true;},load(){assert.fail('unexpected download');}}};
 const p=await quickSession(t,{player,setup:w=>{
  w.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  w.setInterval=fn=>{poll=fn;return 1;};
 }});
 await p.voice('Use Michael’s voice');
 await p.voice('Remember my Talk settings');
 p.live.end();state.ready=false;state.selected=null;
 await p.start();await p.flush();
 assert.equal(loads,1);
 return {p,state,played,poll:()=>poll(),complete:async(ok=true)=>{
  state.ready=ok;state.busy=false;
  if(ok)resolve();else reject(Error('Unavailable'));
  await p.flush();
 }};
}
test('A saved voice can speak as soon as the player is ready without a 400 ms tick',async t=>{
 const {p,state,complete,played}=await savedSession(t);
 await complete();assert.equal(state.selected,'am_michael');
 p.live.reply('Local chart ready.');
 assert.deepEqual(played.at(-1),['am_michael','Local chart ready.']);
});
test('Closing Talk while the voice loads cannot select it or restart audio',async t=>{
 const {p,state,complete,played}=await savedSession(t);
 p.live.end();const count=played.length;
 await complete();assert.equal(state.selected,null);assert.equal(played.length,count);
});
test('A delayed ready tick cannot displace a later style choice',async t=>{
 const {p,state,complete,poll}=await savedSession(t);
 await complete();await p.voice('Use Heart voice');poll();
 assert.equal(state.selected,'af_heart');
});
test('Unsuccessful restore leaves no selected neural voice and no attempted command',async t=>{
 const {p,state,complete}=await savedSession(t);
 await complete(false);assert.equal(state.selected,null);assert.deepEqual(p.asked,[]);
});
test('The timer can still finish first without double playback',async t=>{
 const {p,state,complete,poll,played}=await savedSession(t);
 state.busy=false;state.ready=true;poll();
 assert.equal(state.selected,'am_michael');const count=played.length;
 await complete();assert.equal(played.length,count);assert.deepEqual(p.asked,[]);
});
