import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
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
async function ok(p,q){
 const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;
}
async function preview(q='mark supply and demand'){
 const p=page();await ok(p,q);return p;
}
test('natural request, evidence, invalidation, narrowing and exact approval',async()=>{
 const p=await preview();
 assert.match(await ok(p,'why there?'),/supply 12 to 15.5.*Body top 12 to wick high 15.5.*\ndemand 5 to 8.*Wick low 5 to body bottom 8.*\nMost recent qualifying pivot per side in 50 candles on panel 2/);
 assert.match(await ok(p,'what invalidates it?'),/supply.*strictly above 15.5.*demand.*strictly below 5/);
 assert.match(await ok(p,'just show demand instead'),/50 candles.*demand 5 to 8/);
 assert.equal(p.layers.length,0);
 assert.doesNotMatch(await ok(p,'why there'),/supply 12/);
 assert.equal((await p.ask('confirm supply 12 to 15.5 and demand 5 to 8 on panel 2')).ok,false);
 await ok(p,'confirm demand 5 to 8 on panel 2');assert.equal(p.layers.length,1);
});
test('named reasoning carries into pronouns and other-side invalidation',async()=>{
 const p=await preview();await ok(p,'why is the demand zone there?');
 const text=await ok(p,'what would invalidate it?');
 assert.match(text,/demand.*below 5.*5 above that edge/);assert.doesNotMatch(text,/supply/);
 assert.match(await ok(p,'what about the other side?'),/supply.*above 15.5.*5.5 below that edge/);
 assert.match(await ok(p,'why there'),/supply.*Close 9 fell below/);
 assert.equal(p.layers.length,0);
});
test('wick or equal close does not invalidate and forming price stays separate',async()=>{
 const p=await preview();Object.assign(p.bars[58],{high:17,close:15.5});p.bars[59].close=9.5;
 assert.match(await ok(p,'what invalidates supply?'),/strictly above 15.5.*exactly on the edge.*wick.*equal close/);
 assert.match(await ok(p,'does a wick count?'),/supply.*Last completed close 15.5/);
});
test('why and invalidation mark provisional evidence explicitly',async()=>{
 const p=page();Object.assign(p.bars[57],{low:4,open:8,close:9,high:10});p.bars[59].close=11;
 await ok(p,both);
 assert.match(await ok(p,'why demand there?'),/Forming price 11.*Provisional/);
 assert.match(await ok(p,'what invalidates that zone?'),/strictly below 4.*depends on the forming candle/);
});
test('ambiguous edits leave both ranges unchanged',async()=>{
 const p=await preview();await ok(p,'why there');
 for(const q of ['just show that one','keep the other one instead'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await ok(p,'review zone preview'),/supply 12 to 15.5 and demand 5 to 8/);
});
test('explicit selection and undo preserve window and both sides',async()=>{
 const p=await preview(both);await ok(p,'explain the demand zone');
 assert.match(await ok(p,'just show that one instead'),/20 candles.*demand 5 to 8/);
 assert.match(await ok(p,'show the other side instead'),/20 candles.*supply 12/);
 await ok(p,'undo zone preview edit');await ok(p,'undo zone preview edit');
 assert.match(await ok(p,'review zone preview'),/supply 12 to 15.5 and demand 5 to 8/);
 assert.equal(p.layers.length,0);
});
test('natural side and count change stays a preview',async()=>{
 const p=await preview();await ok(p,'actually, just show me the demand zone over the last 30 bars instead');
 assert.match(await ok(p,'review zone preview'),/30 candles.*confirm demand 5 to 8 on panel 2/);
 assert.match(await ok(p,'just show both zones instead'),/30 candles.*supply.*demand/);
 assert.equal(p.layers.length,0);
});
test('read-only questions do not restart approval clock',async()=>{
 const p=await preview();p.env.now=()=>26000;
 await ok(p,'why there');await ok(p,'what invalidates it');
 assert.match(await ok(p,'review zone preview'),/5 seconds left/);
 p.env.now=()=>31000;assert.equal((await p.ask('what invalidates it')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('stale contextual selection cannot narrow a newly discussed side',async()=>{
 const p=await preview();await ok(p,'why supply there');const queued=p.plan('just show that one');
 await ok(p,'why demand there');assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.match(await ok(p,'review zone preview'),/supply.*demand/);
});
test('queued question cannot leak into a replacement preview',async()=>{
 const p=await preview();const queued=p.plan('why there');await ok(p,'just show demand instead');
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 await ok(p,'approve drawing');assert.equal(p.layers.length,1);
});
for(const [what,edit] of Object.entries({
 'pivot':p=>p.bars[52].high++,'new candle':p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+60}),
 'panel':p=>p.state.activeChart++,'layout':p=>p.state.layout=1,'market':p=>p.state.market='eur',
 'timeframe':p=>p.state.frame='2h','replay':p=>p.cx.replay=()=>true,'hidden':p=>p.cx.visible=()=>false,
 'expiry':p=>p.env.now=()=>31000,'clock rollback':p=>p.env.now=()=>999
}))test('reject changed '+what,async()=>{
 const p=await preview();const plan=p.plan('just show demand instead');edit(p);
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.layers.length,0);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('a comparative answer can be selected by pronoun but a tie cannot',async()=>{
 const p=await preview();await ok(p,'which zone is wider');
 assert.match(await ok(p,'what invalidates it'),/supply.*above 15.5/);
 await ok(p,'which one is closer');assert.equal((await p.ask('just keep that one')).ok,false);
 await ok(p,'which zone is newer');await ok(p,'just show that one');
 assert.doesNotMatch(await ok(p,'review zone preview'),/supply/);
});
test('what about the other side follows the last question and does not change inclusion',async()=>{
 const p=await preview();await ok(p,'why did you put supply there?');
 assert.match(await ok(p,'what about demand?'),/demand 5 to 8.*Pivot/);
 assert.match(await ok(p,'when is it invalid?'),/strictly below 5/);
 assert.match(await ok(p,'review zone preview'),/supply 12.*demand 5/);
});
test('absent side cannot be explained and failed edits preserve original deadline',async()=>{
 const p=await preview('mark demand');p.env.now=()=>26000;
 assert.equal((await p.ask('what invalidates supply')).ok,false);
 assert.equal((await p.ask('just show supply over 200 bars instead')).ok,false);
 assert.match(await ok(p,'review zone preview'),/5 seconds left.*confirm demand/);
});
test('after cancellation a delayed explanation has no authority over another draft',async()=>{
 const p=await preview();const queued=p.plan('what invalidates it');
 await ok(p,'cancel zone preview');await ok(p,'mark demand');
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.match(await ok(p,'review zone preview'),/confirm demand/);
});
