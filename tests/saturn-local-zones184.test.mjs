import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function chart(kind='supply and demand',mutate=()=>{}){
 const bars=Array.from({length:60},(_,i)=>({time:1700000000+i*60,open:10,close:10,high:11,low:9}));
 for(let j=0;j<4;j++){
  Object.assign(bars[20+j*10],{open:12+j,close:11,low:10.5,high:17+j});
  Object.assign(bars[25+j*10],{open:8-j,close:9,high:9.5,low:4-j});
 }
 mutate(bars);
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=async(q,expect=true)=>{
  const result=await tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
  assert.equal(result.ok,expect,q+' • '+result.text);return result.text;
 };
 await ask('mark '+kind+' zones over the last 50 candles');
 return {bars,ask,layers};
}
test('rank completed candidates and keep a selected pivot tied to the displayed order',async()=>{
 const {ask,layers}=await chart();
 assert.match(await ask('list supply options by distance'),/supply option 1 • 12 to 17.*3 touching bars.*next options/s);
 assert.match(await ask('next options'),/option 4 \(current\).*15 to 20/s);
 assert.match(await ask('next page',false),/unchanged/);
 assert.match(await ask('previous options'),/supply option 1/);
 assert.match(await ask('explain option two'),/13 to 18/);
 assert.match(await ask('preview option two'),/confirm supply 13 to 18 and demand 1 to 5/);
 assert.match(await ask('undo zone preview edit'),/confirm supply 15 to 20 and demand 1 to 5/);
 assert.equal(layers.length,0);
});
test('joint selection requires both confirmed sides and remains a preview',async()=>{
 const {ask,layers}=await chart();
 assert.match(await ask('use nearest retested supply and demand zones'),/confirm supply 12 to 17 and demand 4 to 8/);
 assert.equal(layers.length,0);
 await ask('confirm supply 12 to 17 and demand 4 to 8 on panel 2');
 assert.ok(layers.length);
});
test('ties, missing sides and ambiguous option numbers never silently pick another zone',async()=>{
 const {ask,layers}=await chart();
 assert.match(await ask('try widest supply and demand zones',false),/Tied/);
 await ask('list both options');
 assert.match(await ask('use option one',false),/Name the side/);
 assert.match(await ask('review zone preview'),/confirm supply 15 to 20 and demand 1 to 5/);
 assert.equal(layers.length,0);
 const one=await chart('supply');
 assert.match(await one.ask('use closest supply and demand zones',false),/need both/);
});
test('filter by completed touches, switch sides and invalidate stale option numbers',async()=>{
 const {ask,bars,layers}=await chart();
 assert.match(await ask('show fresh supply options'),/1 fresh.*0 touching bars/s);
 assert.match(await ask('show the other side'),/demand.*1 fresh/);
 assert.match(await ask('only retested ones'),/3 retested/);
 assert.match(await ask('rank them by touches'),/1 touching bar/);
 bars[25].low=3.8;
 assert.match(await ask('preview demand option 1',false),/pivot history changed/);
 assert.equal(layers.length,0);
});
test('compare same-side options, preserve ties, and use the order after a swap',async()=>{
 const {ask,layers}=await chart();
 await ask('list supply options by distance');
 const pair=await ask('compare options one and three');
 assert.match(pair,/First • supply option 1.*12 to 17.*Second • supply option 3.*14 to 19.*Overlap from 14 to 17.*width 3/s);
 assert.match(await ask('what invalidates each?'),/strictly above 17.*strictly above 19/s);
 assert.match(await ask('preview the wider one',false),/tied/);
 assert.match(await ask('use both',false),/one zone per side/);
 assert.match(await ask('swap them'),/First • supply option 3/);
 assert.match(await ask('use the first one'),/confirm supply 14 to 19 and demand 1 to 5/);
 assert.equal(layers.length,0);
});
test('compare across sides, preview as one edit and undo together',async()=>{
 const {ask,layers}=await chart();
 await ask('list both options by distance');
 assert.match(await ask('compare supply option 2 with demand option 1'),/strictly above 18.*strictly below 4.*Gap between zones • 5/s);
 assert.match(await ask('preview both'),/confirm supply 13 to 18 and demand 4 to 8/);
 assert.match(await ask('undo zone preview edit'),/confirm supply 15 to 20 and demand 1 to 5/);
 assert.equal(layers.length,0);
});
test('a failed comparison clears previous choices and a fresh comparison restores them',async()=>{
 const {ask,layers}=await chart();
 await ask('list both options by distance');
 await ask('compare supply option 2 with demand option 1');
 assert.match(await ask('compare options 1 and 2',false),/Name the listed side/);
 assert.match(await ask('use the first one',false),/Compare two available/);
 assert.match(await ask('preview supply option 1 and demand option 9',false),/Neither side changed/);
 await ask('compare demand option 3 vs supply option 1');
 assert.match(await ask('use the less tested one'),/confirm supply 15 to 20 and demand 2 to 6/);
 assert.equal(layers.length,0);
});
test('direct pair preview, return to list and stale candle rejection',async()=>{
 const {ask,bars,layers}=await chart();
 await ask('list both options by distance');
 await ask('compare supply option 1 and demand option 1');
 assert.match(await ask('back to the options'),/supply option 1.*demand option 1/s);
 assert.match(await ask('preview supply option 2 and demand option 3'),/confirm supply 13 to 18 and demand 2 to 6/);
 await ask('list supply options');
 await ask('compare options 1 and 2');
 bars[28].high=11.5;
 assert.match(await ask('preview the second',false),/pivot history changed/);
 assert.equal(layers.length,0);
});
test('use only the common completed window and distinguish adjacent touches from visits',async()=>{
 const {ask,layers}=await chart('supply and demand',bars=>{bars[51].high=17;bars[59].high=17;});
 await ask('list supply options by distance');
 await ask('compare options 1 and 3');
 assert.match(await ask('which bars touched both?'),/2 of 16 shared completed bars touched it in 1 run.*2 bars touched both.*Intrabar order is unknown/s);
 assert.match(await ask('use the closer one'),/confirm supply 12 to 17 and demand 1 to 5/);
 assert.equal(layers.length,0);
});
