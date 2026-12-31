import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../../assets/pet-tasks.js');
const both='mark supply and demand zones over the last 20 candles';
function page(){
 const bars=Array.from({length:60},(_,i)=>({time:1700000000+i*60,open:10,close:10,high:11,low:9,
  ...({52:{open:12,close:11,high:15.5,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 return {bars,layers,state,cx,env,ask,plan};
}
async function marked(single=false,initial={}){
 const p=page();
 Object.assign(p.bars.at(-1),initial);
 if(single)Object.assign(p.state,{layout:1,activeChart:1});
 assert.ok((await p.ask(both)).ok);
 assert.ok((await p.ask('approve drawing')).ok);
 p.add=(close=10,high=11,low=9,open=10)=>{
   const b=p.bars.at(-1);
   Object.assign(b,{high,low,close,open});
   p.bars.push({time:b.time+60,open:10,high:11,low:9,close:10});
 };
 return p;
}
const review='what happened since you marked both zones?';
export {tasks,marked,review};
