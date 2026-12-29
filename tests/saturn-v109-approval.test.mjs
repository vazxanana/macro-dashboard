import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='add a custom rolling high/low channel with midpoint over the last 5 closed bars';
function page(n=12){
 const bars=Array.from({length:n+1},(_,i)=>({time:1700000000+i*60,open:10+i,close:11+i,high:12+i,low:9+i}));
 Object.assign(bars.at(-1),{high:999,low:1});
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:x=>x,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);

 return {bars,layers,state,env,plan};
}
import {talk35} from './helpers/talk.mjs';
const start='preview rolling channel over the last five completed bars';
async function session(t,n=12){
 const p=page(n);let now=1000,hold=false,late;
 p.env.now=()=>now;
 const heard=[],s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,
  setup(w){w.Date=class extends Date{static now(){return now;}};},
  receipt:async q=>{const steps=p.plan(q);return steps?tasks.run(steps,p.env):{ok:false,text:'No route'};},
  player:{quiet(){},aloud(text,done){heard.push(text);if(hold){hold=false;late=done;}else done(true);return true;}}});
 t.after(()=>s.live.dispose());
 return {...s,...p,expire:()=>now+=30000,late:()=>late(true),async say(q,freeze=false){
  heard.length=0;hold=freeze;await s.voice(q);return heard.join(' ');
 }};
}
test('a question about rolling channel approval cannot attach a layer',async t=>{
 const p=await session(t);await p.say(start);await p.say('approve drawing?');
 assert.equal(p.layers.length,0);assert.equal(p.asked.length,1);
});
