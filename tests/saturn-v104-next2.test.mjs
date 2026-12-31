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
test('completed bars and clear spoken levels',async t=>{
 const p=await session(t);assert.match(await p.say(start),/5 completed bars.*High 23, midpoint 19.5, low 16.*Preview only/i);
 assert.equal(p.layers.length,0);
});
test('period before the name and wick source',async t=>{
 const p=await session(t,50);assert.match(await p.say('show me a twenty-one period rolling channel using wicks'),/21 completed/);
});
test('hundreds with conjunction',async t=>{
 const p=await session(t,150);assert.match(await p.say('plot rolling high and low channel for one hundred and twenty candles'),/120 completed/);
});
test('explicit source clarification retains period',async t=>{
 const p=await session(t);assert.match(await p.say('preview rolling channel for seven bars on close'),/highs and lows only/i);
 assert.equal(p.asked.length,0);assert.match(await p.say('use wicks'),/7 completed/);
});
test('missing count can be supplied separately',async t=>{
 const p=await session(t);assert.match(await p.say('draw a rolling channel'),/how many/i);
 assert.match(await p.say('six candles'),/6 completed/);
});
test('change period then shorten',async t=>{
 const p=await session(t);await p.say(start);
 assert.match(await p.say('actually make it eight'),/8 completed/);
 assert.match(await p.say('shorten it by two bars'),/6 completed/);assert.equal(p.layers.length,0);
});
test('comparison and undo retain engine history',async t=>{
 const p=await session(t);await p.say(start);await p.say('use eight bars');
 assert.match(await p.say('compare the periods'),/before/i);assert.match(await p.say('undo that change'),/5 completed/);
});
test('source question is local',async t=>{
 const p=await session(t);await p.say(start);assert.match(await p.say('which price source did you use'),/wicks/i);assert.equal(p.asked.length,1);
});
test('only exact approval can draw',async t=>{
 const p=await session(t);await p.say(start);await p.say('yes');await p.say('please approve drawing');
 assert.equal(p.asked.length,1);await p.say('approve drawing');assert.equal(p.layers.length,1);
});
test('discard pending preview',async t=>{
 const p=await session(t);await p.say(start);await p.say('discard the channel');assert.equal(p.asked.at(-1),'cancel channel preview');assert.equal(p.layers.length,0);
});
for(const q of ['five or six','one','three hundred and one','5.5','five then approve drawing','five [noise]'])test('no dispatch for '+q,async t=>{
 const p=await session(t);await p.say('preview rolling channel for '+q);assert.deepEqual(p.asked,[]);
});
test('late playback cannot approve an interrupted preview',async t=>{
 const p=await session(t);await p.say(start,true);await p.say('approve drawing');p.late();assert.equal(p.layers.length,0);assert.equal(p.asked.length,1);
});
test('expiry blocks correction',async t=>{
 const p=await session(t);await p.say(start);p.expire();await p.say('make it eight');assert.equal(p.asked.length,1);
});

test('source retry applies the revised period to the same draft',async t=>{
 const p=await session(t);await p.say(start);await p.say('make it eight bars using closes');
 assert.equal(p.asked.length,1);assert.match(await p.say('use highs and lows'),/8 completed/);
 assert.equal(p.asked.at(-1),'make it 8');
});
test('interrupt then review and approve the replay only',async t=>{
 const p=await session(t);await p.say(start,true);assert.match(await p.say('review channel preview'),/5 completed/);
 p.late();await p.say('approve drawing');assert.equal(p.layers.length,1);
});
test('panel change blocks approval',async t=>{
 const p=await session(t);await p.say(start);p.state.activeChart++;await p.say('approve drawing');
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
