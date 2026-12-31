import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {talk35} from './helpers/talk.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const scan='Can you show me a trading opportunity on this chart?';
async function session(t,retest=true){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const bars=Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
  ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]}));
 if(retest)Object.assign(bars[58],{low:7,open:9});
 const layers=[];
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>({timeToCoordinate:t=>t})},
  series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>100-p}};
 let now=1000;
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>now};
 const f=await talk35(false,{speechChart:()=>state,chartState:()=>state,receipt:async text=>{
  const route=tasks.planContext(text,env)||tasks.plan(text);
  return route?tasks.run(route,env):{ok:false,text:'Unrecognized.'};
 }});
 t.after(()=>f.live.dispose());
 await f.voice(scan);
 return {...f,state,layers,expire:()=>now+=30000};
}
test('A spoken setup preview invitation accepts the exact suggested reply once playback ends',async t=>{
 const f=await session(t);
 assert.match(f.spoken.join(' '),/mark that setup/i);
 const result=await f.voice('Mark that setup.');
 assert.deepEqual(f.asked,[scan,'Mark that setup.']);
 assert.match(result,/approval command on screen/i);
 assert.deepEqual(f.layers,[]);
});
test('The spoken review restart prompt accepts its exact read-only follow-up',async t=>{
 const f=await session(t);
 f.expire();
 assert.match(await f.voice('Why that one?'),/check for a trade setup/i);
 assert.match(await f.voice('Check for a trade setup.'),/demand retest/i);
 assert.deepEqual(f.layers,[]);
});
for(const side of ['supply','demand'])test('Voice keeps the original width question for '+side,async t=>{
 const f=await session(t,false);
 assert.match(await f.voice('How wide is it?'),/which side/i);
 const result=await f.voice(side);
 assert.match(result,new RegExp(side+'.*width 3','i'));
 assert.deepEqual(f.layers,[]);
});
test('Repeating the entire spoken suggestion is still treated as playback',async t=>{
 const f=await session(t);
 await f.voice('Say mark that setup for a preview.');
 assert.deepEqual(f.asked,[scan]);
 assert.deepEqual(f.layers,[]);
});
