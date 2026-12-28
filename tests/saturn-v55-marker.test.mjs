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
 const p=zonePage();Object.assign(p.bars[58],bar);Object.assign(p.bars[59],{high:11,close:10});
 const result=await p.ask(scan);assert.ok(result.ok,result.text);return p;
}
for(const [name,bar,tip,y] of [['demand',{open:9,low:7,close:10},'low 7',96],['supply',{open:11,high:13,close:10},'high 13',84]]){
 test('annotate reviewed '+name+' candle with its zone and close',async()=>{
  const p=await review(bar);const r=await p.ask('highlight the retest candle');
  assert.ok(r.ok,r.text);assert.match(r.text,/Retest candle.*chart time/);assert.ok(r.text.includes(tip+' and close 10'));
  assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);p.paint();
  assert.ok(p.ops.some(x=>x[0]==='lineTo'&&x[1]===58&&x[2]===y));
  assert.ok(p.ops.some(x=>x[0]==='lineTo'&&x[1]===63&&x[2]===90));
  assert.equal(p.ops.filter(x=>x[0]==='rect').length,1);
  assert.equal(p.ops.filter(x=>x[0]==='fillText'&&x[1]==='Retest').length,1);
  await p.ask('undo Saturn drawing');assert.equal(p.layers.length,0);
 });
}
test('focus change invalidates a previously staged setup',async()=>{
 const p=await review();await p.ask('mark it');await p.ask('what about supply');assert.equal((await p.ask('mark it')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('change sides without a second preview cannot approve old side',async()=>{
 const p=await review();await p.ask('mark the setup with its candle');await p.ask('how wide is supply');
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
for(const event of ['expired','panel','replay','revised','invalidated'])test('reject marker after '+event,async()=>{
 const p=await review();assert.ok((await p.ask('point out the confirmation candle')).ok);
 if(event==='expired')p.env.now=()=>31000;
 if(event==='panel')p.state.activeChart=2;
 if(event==='replay')p.cx.replay=()=>true;
 if(event==='revised')p.bars[58].low=6;
 if(event==='invalidated'){p.bars[59].low=3;p.bars[59].close=4;}
 assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
});
test('no marker for unconfirmed chart',async()=>{
 const p=await review({});assert.equal((await p.ask('mark the setup candle')).ok,false);assert.equal(p.layers.length,0);
});
for(const [q,side,re] of [
 ['how wide is it','demand',/Demand.*Width 3/],
 ['what would invalidate it','the supply zone',/above 15/],
 ['did we touch it','supply',/high 11 missed/],
 ['how deep was the touch','demand',/missed the zone/],
 ['how much clearance was there','supply',/Clearance 2/]
])test('clarify '+q,async()=>{
 const p=await review({});assert.match((await p.ask(q)).text,/Which side/);
 assert.match((await p.ask(side)).text,re);assert.equal(tasks.setupReviewTurn(side,p.env),null);
});
