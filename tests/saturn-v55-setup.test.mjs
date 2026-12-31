import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
function drawingPage(){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1},layers=[],ops=[];
 const bars=[1,1,5,1,1,7,1,1,4,1,1,9].map((n,i)=>({time:1700000000+3600*i,open:20,close:20,high:20+n,low:20-n}));
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-1700000000)/3600})},
 series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1),priceToCoordinate:p=>100-p}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const context={};for(const k of ['save','beginPath','moveTo','lineTo','rect','fillRect','stroke','restore','fillText'])context[k]=(...a)=>ops.push([k,...a]);
 const paint=()=>layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 return {ask,paint,ops,state,cx,bars,layers,env};
}
function zonePage(){
 const p=drawingPage();p.bars.splice(0,12,...Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
 ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]})));return p;
}
const scan='Can you show me a trading opportunity on this chart?';
async function review(bar={low:7,open:9,close:10}){
 const p=zonePage();Object.assign(p.bars[58],bar);Object.assign(p.bars[59],{high:99,close:99});
 const result=await p.ask(scan);assert.ok(result.ok,result.text);return p;
}
for(const q of [scan,'show a trade oppurtunity','Hey Saturn, please find me a trade setup here','Do you see any trading opportunities right now?','Is there a setup on this chart?','Show me the setup on my chart','Scan for trading setups','Could you check for a trade opportunity, please?'])
 test('route locally '+q,async()=>{
  const p=zonePage();const route=tasks.setupReviewTurn(q,p.env);
  assert.deepEqual(route,[{do:'chartDrawing',kind:'setup'}]);assert.equal(tasks.chartDrawingIntent(q).kind,'setup');
  assert.match((await tasks.run(route,p.env)).text,/No order placed/);assert.deepEqual(p.layers,[]);
 });
for(const q of ['show a trade opportunity and buy','do not show a trade opportunity','find a trade setup then approve drawing','mark it and buy','why that one and save a note','show me the setup on this chart and mark it','what would invalidate it and sell','compare supply and demand then draw a box'])
 test('decline compound or negated request '+q,async()=>{
  const p=await review();assert.equal(tasks.setupReviewTurn(q,p.env),null);
 });
test('explain and mark the same setup with separate approval',async()=>{
 const p=await review();assert.match((await p.ask('why that one?')).text,/Demand.*low 7 touched/);
 assert.match((await p.ask('mark it')).text,/approve drawing/);assert.equal(p.layers.length,0);
 assert.ok((await p.ask('approve drawing')).ok);p.paint();
 assert.deepEqual(p.ops.filter(x=>x[0]==='rect').map(x=>x[2]),[92]);
});
for(const [q,re] of [
 ['what would invalidate it?',/below 5.*wick/],
 ['how far from demand?',/2 price units above/],
 ['how wide is the zone?',/Width 3/],
 ['did price touch it?',/low 7 touched/],
 ['what would confirm it?',/Last completed candle\. Demand 5 to 8\. 4 of 4 checks passed\. Possible demand retest\.\nPassed — previous close 11 was 3 above the edge at 8\.\nPassed — the low at 7 reached 1 inside the zone, leaving 2 to the far edge\.\nPassed — final close 10 was 2 above the edge at 8\.\nPassed — the close at 10 was 1 above the open at 9\. Each check uses the previous 49 candles for zones\. The forming candle is excluded\./],
 ['what checks passed?',/Previous close 11 passed.*touch passed.*outside passed.*bullish body passed/],
 ['which zone is closer?',/Both are equally close/],
 ['did you include the live candle?',/49 completed.*excluded the live/],
 ['what about the other side?',/Supply 12 to 15/]
])test('respond using reviewed candle '+q,async()=>{
 const p=await review();const result=await p.ask(q);assert.match(result.text,re);
 assert.doesNotMatch(result.text,/99/);assert.equal(p.layers.length,0);
});
test('explicit side updates focus without marking a different setup',async()=>{
 const p=await review();await p.ask('what about supply');
 assert.match((await p.ask('what would invalidate it')).text,/above 15/);
 assert.equal((await p.ask('mark it')).ok,false);
 assert.match((await p.ask('what about the other side')).text,/Demand/);
});
test('no side requires clarification',async()=>{
 const p=await review({});assert.match((await p.ask('how wide is it')).text,/Which side/);
 assert.equal((await p.ask('mark it')).ok,false);
});
test('supply checklist, distance and comparison',async()=>{
 const p=await review({open:11,high:13,close:9});
 assert.match((await p.ask('show me the checklist')).text,/bearish body passed/);
 assert.match((await p.ask('distance to it')).text,/3 price units below/);
 assert.match((await p.ask('compare both zones')).text,/Demand is closer/);
});
for(const event of ['expired','bar','panel','replay'])test('reject stale followup '+event,async()=>{
 const p=await review();
 if(event==='expired')p.env.now=()=>31000;
 if(event==='bar')p.bars[58].low=6;
 if(event==='panel')p.state.activeChart=2;
 if(event==='replay')p.cx.replay=()=>true;
 const r=await p.ask('mark it');assert.equal(r.ok,false);assert.match(r.text,/fresh review/);
 assert.equal(tasks.setupReviewTurn('why that one',p.env),null);assert.equal(p.layers.length,0);
});

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('front of the actual ask handler routes chart requests before reader and generic chat',async()=>{
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const start=source.indexOf('async function ask(q,voiceCheck=null,trendToken=null)');
 const end=source.indexOf('  const handoff=',start);
 assert.ok(start>0&&end>start&&end<source.indexOf('if(reader)',start));
 const p=zonePage();Object.assign(p.bars[58],{low:7,open:9,close:10});
 const responses=[],topics=[];
 const ask=runInNewContext('('+source.slice(start,end)+'return "fallback";})',{
  brain:{releaseJournalTopic:q=>topics.push(q)},busy:false,disposed:false,identityReady:true,live:null,moods:null,clearBacktest(){},pendingDeparture:null,
  chartPage:true,window:{AureumPetTasks:tasks},petWorld:p.env,handoffGeneration:0,clearRecovery(){},message(){},input:{},working(){},
  doSteps:async route=>responses.push(await tasks.run(route,p.env))
 });
 for(const q of [scan,'why that one','what would invalidate it','mark it'])await ask(q);
 assert.equal(responses.length,4);assert.match(responses[0].text,/Possible demand/);
 assert.match(responses[2].text,/below 5/);assert.match(responses[3].text,/approve drawing/);
 assert.equal(await ask('read my notes'),'fallback');assert.equal(p.layers.length,0);
 assert.deepEqual(topics,[scan,'why that one','what would invalidate it','mark it','read my notes']);
});
