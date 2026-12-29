import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {talk35} from './helpers/talk.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const scan='Could you give me a quick set up brief?';
async function session(t,retest=true){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const bars=Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
  ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]}));
 if(retest)Object.assign(bars[58],{low:7,open:9});
 const layers=[];
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>({timeToCoordinate:t=>t})},
  series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>100-p}};
 let now=1000,preview=null;
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>now};
 const f=await talk35(false,{setup(w){w.Date=class extends Date{static now(){return now;}};},zonePreview:()=>preview,speechChart:()=>state,chartState:()=>state,receipt:async text=>{
  const route=tasks.planContext(text,env)||tasks.plan(text);
  return route?tasks.run(route,env):{ok:false,text:'Unrecognized.'};
 }});
 t.after(()=>f.live.dispose());
 await f.voice(scan);
 t.after(()=>assert.deepEqual(layers,[]));
 return {...f,state,layers,change:()=>preview={},expire:()=>now+=30000};
}
test('spoken setup brief reads the current chart',async t=>{
 const p=await session(t);
 assert.deepEqual(p.asked,['check for a trade setup']);
 assert.match(p.spoken.join(' '),/possible demand retest/i);
});
for(const [query,route,answer] of [
 ['How wide is the supply zone?','how wide is supply',/supply 12 to 15.*width 3/i],
 ['How close are we to demand?','distance to demand',/2 price units above/i],
 ['Did we tag supply?','did price touch supply',/high 11 missed/i],
 ['How deep did we get into demand?','how deep was the touch of demand',/touch depth 1.*33.3%/i],
 ['What would rule out supply?','what would break supply',/completed close above 15/i],
 ['What would count as confirmation for demand?','what would confirm demand',/bullish candle must close back above 8/i],
 ['How far did we close past supply?','how far did price close beyond supply',/clearance 2 price units below 12/i],
 ['What should we watch for next on demand?','what about the next candle on demand',/next candle closes.*close above 8/i],
 ['Which one is closest?','which zone is closer',/equally close/i],
 ['Did that count the open bar?','did you use the live candle',/excluded the live candle/i],
 ['Walk me through the checks','what checks passed',/passed/i],
 ['Give me the gist','in plain english',/possible demand retest/i]
])test(query,async t=>{
 const p=await session(t);assert.match(await p.voice(query),answer);
 assert.deepEqual(p.asked.slice(1),[route]);
});
test('side, pronoun and explicit correction preserve the question',async t=>{
 const p=await session(t);
 await p.voice('How wide is supply?');
 assert.match(await p.voice('What about demand?'),/demand.*width/i);
 assert.match(await p.voice('How far are we from it?'),/demand.*2 price units/i);
 assert.match(await p.voice('No, supply not demand'),/supply.*2 price units/i);
 assert.match(await p.voice('And the other side?'),/demand.*2 price units/i);
 assert.deepEqual(p.asked.slice(1),['how wide is supply','how wide is demand','distance to demand','distance to supply','distance to demand']);
});
for(const words of ['some ply','sup ply','de mand','the man','dem and'])test('clarify '+words,async t=>{
 const p=await session(t);
 assert.match(await p.voice('What would break '+words+' zone?'),/invalidation.*supply or demand/i);
 assert.equal(p.asked.length,1);
 assert.match(await p.voice('I meant demand'),/completed close below 5/i);
 assert.deepEqual(p.asked.slice(1),['what would break demand']);
});
test('wait across a pause then answer without a second prompt',async t=>{
 const p=await session(t);
 assert.equal(await p.voice('How wide is the'),'');assert.equal(p.asked.length,1);
 assert.match(await p.voice('the demand zone'),/demand.*width/i);
 assert.deepEqual(p.asked.slice(1),['how wide is demand']);
});
test('ask for the missing side at timeout',async t=>{
 const p=await session(t);
 await p.voice('Did we tag');p.scheduled.get(2300)();await p.flush();
 assert.match(p.spoken.join(' '),/which side/i);
 assert.match(await p.voice('supply'),/missed the zone/i);
});
for(const event of ['expiry','chart','preview','approval','mixed'])test('clarification blocks '+event,async t=>{
 const p=await session(t);await p.voice('How close are we to some ply?');
 if(event==='expiry')p.expire();
 if(event==='chart')p.state.activeChart++;
 if(event==='preview')p.change();
 const text=await p.voice(event==='approval'?'apply chart setup':event==='mixed'?'supply and draw it':'supply');
 assert.match(text,/fresh setup brief|nothing was applied/i);assert.equal(p.asked.length,1);
});
test('no bundled setup or drawing command',async t=>{
 const p=await session(t);
 assert.match(await p.voice('How wide is supply then mark it?'),/separately/i);
 assert.match(await p.voice('Give me a setup brief and apply chart setup'),/separately/i);
 assert.equal(p.asked.length,1);
});
test('a repeated side and filler word stay in a single question',async t=>{
 const p=await session(t);
 assert.match(await p.voice('How wide is, um, demand demand zone?'),/demand.*width/i);
 assert.deepEqual(p.asked.slice(1),['how wide is demand']);
});
test('two possible sides require a choice even after a recap',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Did we tag supply or demand?'),/which side/i);
 assert.match(await p.voice('What did you hear?'),/touch.*which side/i);
 assert.match(await p.voice('the supply side'),/missed the zone/i);
 assert.deepEqual(p.asked.slice(1),['did price touch supply']);
});
test('a conflicting side correction cannot replace a question',async t=>{
 const p=await session(t);
 await p.voice('How wide is supply?');
 assert.match(await p.voice('No, supply not demand'),/one clear side/i);
 assert.deepEqual(p.asked.slice(1),['how wide is supply']);
});
