import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {talk35} from './helpers/talk.mjs';

async function frameChoice(t){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const bars=Array.from({length:12},(_,i)=>({time:1700000000+i*3600,open:20,close:20,high:21+i,low:19}));
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
  series:{attachPrimitive(){},detachPrimitive(){},priceToCoordinate:p=>p},
  chart:{timeScale:()=>({timeToCoordinate:t=>t})}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const p=await talk35(false,{speechChart:()=>state,receipt:text=>tasks.run(tasks.planContext(text,env)||tasks.plan(text),env)});
 t.after(()=>p.live.dispose());
 await p.voice('draft a box over eleven candles');
 await p.voice('preview drawings');
 state.frame='15m';
 assert.match(await p.voice('copy drawing preview from one hour'),/keeping duration.*keeping counts/);
 return p;
}

for(const [cancel,answer] of [['cancel','keep counts'],['stop','keeping duration'],['never mind','keep duration']]){
 test(cancel+' invalidates a timeframe choice before a destination draft exists',async t=>{
  const p=await frameChoice(t);
  await p.voice(cancel);
  assert.doesNotMatch(await p.voice(answer),/draft only|box, (?:11|44)|matching nominal duration/i);
  assert.equal(p.asked.some(q=>/last 44 candles/i.test(q)),false);
  assert.match(await p.voice('copy drawing preview from one hour keeping counts'),/draft only.*box, 11/i);
 });
}
