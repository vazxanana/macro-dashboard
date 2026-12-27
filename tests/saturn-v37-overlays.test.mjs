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
const box='draw a box around the last 12 candles';
test('Chart overlays preview, draw at candle coordinates and undo separately',async()=>{
 for(const [q,op] of [[box,['rect',0,71,11,18]],['mark the highs and lows of the last 12 candles',['lineTo',500,89]],
 ...['highs','lows'].map((s,i)=>['draw a trend line through the last two swing '+s+' over 12 candles',['lineTo',8,i?84:76]]),
 ['create a 5-candle range midpoint indicator',['lineTo',11,80]]]){
  const p=drawingPage();
  assert.equal((await p.ask(q)).ok,true);assert.equal(p.layers.length,0);
  assert.equal((await p.ask('approve drawing')).ok,true);
  p.paint();assert.ok(p.ops.some(x=>JSON.stringify(x)===JSON.stringify(op)),JSON.stringify(p.ops));
  assert.equal((await p.ask('approve drawing')).ok,false);
  p.state.frame='5m';p.ops.length=0;p.paint();assert.equal(p.ops.length,0);
  p.state.frame='1h';await p.ask('undo Saturn drawing');assert.equal(p.layers.length,0);
 }
});
test('Expired, stale, replay and changed panel requests cannot draw',async()=>{
 for(const mutate of [p=>p.env.now=()=>31000,p=>p.bars[0].high=99,p=>p.cx.replay=()=>true,p=>p.state.activeChart=2]){
  const p=drawingPage();await p.ask(box);mutate(p);
  assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 }
});
test('Midpoint indicator follows new highs and undo preserves prior box',async()=>{
 const p=drawingPage();await p.ask(box);await p.ask('approve drawing');
 await p.ask('add a 5 candle range midpoint indicator');await p.ask('approve drawing');
 p.bars.at(-1).high=33;p.paint();assert.deepEqual(p.ops.at(-3),['lineTo',11,78]);
 await p.ask('undo saturn drawing');assert.equal(p.layers.length,1);
 p.bars.at(-1).high=29;assert.equal((await p.ask(box)).ok,false);
});
function zonePage(){
 const p=drawingPage();p.bars.splice(0,12,...Array.from({length:60},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,
 ...({52:{open:12,close:11,high:15,low:10},54:{close:9},55:{open:8,close:9,high:10,low:5},57:{close:11}})[i]})));return p;
}
test('Zone selection, support, Fibonacci and rolling channel render and undo',async()=>{
 for(const [i,q] of ["mark supply","mark demand","mark supply and demand","mark support and resistance","draw Fibonacci retracement","add a Donchian channel"].entries()){
  const p=zonePage(),r=await p.ask(q);assert.equal(r.ok,true,r.text);
  assert.equal((await p.ask('approve drawing')).ok,true,q);
  p.paint();
  const commands=p.ops.filter(op=>op[0]===['rect','rect','rect','lineTo','fillText','lineTo'][i]);
  assert.equal(commands.length,[1,1,2,2,7,20][i],q);
  if(i===0)assert.equal(commands[0][2],85);
  if(i===1)assert.equal(commands[0][2],92);
  if(i===4)assert.equal(commands[4][1],'61.8%');
  await p.ask('undo Saturn drawing');assert.equal(p.layers.length,0);
 }
});
test('Broken supply blocks stale approval and a partial preview says what is missing',async()=>{
 const p=zonePage();await p.ask('mark supply and demand');
 Object.assign(p.bars.at(-1),{high:17,close:16});
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal((await p.ask('mark supply')).ok,false);
 assert.match((await p.ask('mark supply and demand')).text,/no confirmed supply/);
 assert.equal(p.layers.length,0);
});
test('Screenshot request stays on chart and checks directional retests without executing',async()=>{
 for(const [bar,pattern] of [[{},/No confirmed retest/],[{open:9,low:7,close:10},/Possible demand retest/],[{open:11,high:13,close:10},/Possible supply retest/]]){
  const p=zonePage();p.bars[57].close=11;Object.assign(p.bars[58],{close:10},bar);Object.assign(p.bars[59],{high:99,close:99});
  const r=await p.ask('show a trade oppurtunity');
  assert.match(r.text,pattern);assert.match(r.text,/Demand 5 to 8. Supply 12 to 15/);
  assert.equal(p.layers.length,0);assert.equal((await p.ask('approve drawing')).ok,false);
 }
 assert.equal(tasks.chartDrawingIntent('show a trade opportunity and buy'),null);
 assert.equal((await drawingPage().ask('show me a trade opportunity')).ok,false);
});
test('Mark that setup previews only the identified supply retest and supports undo',async()=>{
 const p=zonePage();
 Object.assign(p.bars[58],{open:11,high:13,low:9,close:10});
 const setup=await p.ask('show a trade opportunity');
 assert.match(setup.text,/Possible supply retest/i);
 const preview=await p.ask('mark that setup');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approved=await p.ask('approve drawing');
 assert.equal(approved.ok,true,approved.text);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect').map(op=>op[2]),[85]);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Cache suspension invalidates drawings even when a chart fails to detach',async()=>{
 const p=zonePage();
 for(const q of ['mark supply','mark demand']){await p.ask(q);await p.ask('approve drawing');}
 await p.ask('draw fibonacci retracement');
 const detach=p.cx.series.detachPrimitive;
 p.cx.series.detachPrimitive=l=>{if(l===p.layers[0])throw Error();detach(l)};
 tasks.clearDrawings(p.env);
 assert.equal(p.layers.length,1);p.paint();assert.deepEqual(p.ops,[]);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal((await p.ask('undo saturn drawing')).ok,false);
});
test('Setup rejects changed history, price invalidation and chart changes',async()=>{
 for(const mutate of [p=>p.bars[58].open=10,p=>p.state.activeChart=3,p=>Object.assign(p.bars[59],{low:3,close:4}),p=>p.env.now=()=>31000]){
  const p=zonePage();Object.assign(p.bars[58],{open:9,low:7,close:10});
  await p.ask('show a trade opportunity');assert.equal((await p.ask('mark that setup')).ok,true);
  mutate(p);assert.equal((await p.ask('approve drawing')).ok,false);assert.equal(p.layers.length,0);
 }
});
test('Review leaves out a supply zone broken on the evaluated candle',async()=>{
 const p=zonePage();Object.assign(p.bars[58],{high:17,close:16});
 assert.match((await p.ask('show a trade opportunity')).text,/Supply none found/);
 assert.equal((await p.ask('mark that setup')).ok,false);
});
test('Custom EMA and SMA blend renders after approval, distinguishes weights and undoes separately',async()=>{
 const p=zonePage();
 const blend='create an indicator blending 60% ema 10 and 40% sma 20';
 const preview=await p.ask(blend);
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approved=await p.ask('approve drawing');
 assert.equal(approved.ok,true,approved.text);
 assert.equal(p.layers.length,1);
 const first=p.layers[0];
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='lineTo').length,40);
 assert.equal((await p.ask(blend)).ok,false);
 assert.equal(p.layers.length,1);
 const revised=await p.ask('create an indicator blending 40% ema 10 and 60% sma 20');
 assert.equal(revised.ok,true,revised.text);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,2);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],first);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Review and mark blend crossings counts both directions and preserves the blend on undo',async()=>{
 const p=zonePage();
 p.bars.slice(-24).forEach((bar,i)=>{
  bar.close=i%2?11:9;
  bar.low=Math.min(bar.low,bar.close);
  bar.high=Math.max(bar.high,bar.close);
 });
 const preview=await p.ask('create an indicator blending 60% ema 10 and 40% sma 20');
 assert.equal(preview.ok,true,preview.text);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,1);
 const blend=p.layers[0];
 const review=await p.ask('review blend crossings');
 assert.match(review.text,/\b10 up\b/i);
 assert.match(review.text,/\b10 down\b/i);
 const markers=await p.ask('mark blend crossings');
 assert.equal(markers.ok,true,markers.text);
 assert.equal(p.layers.length,1);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,2);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='fillText').length,20);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],blend);
});
test('Crossing overlays reject revised history, missing blends and empty results',async()=>{
 const p=zonePage();
 assert.equal((await p.ask('review blend crossings')).ok,false);
 for(const [i,b] of p.bars.entries())b.close=i%2?11:9;
 await p.ask('blend 60 percent ema 10 and 40 percent sma 20');
 await p.ask('approve drawing');
 assert.equal((await p.ask('mark blend crossings')).ok,true);
 for(const b of p.bars)b.close=10;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal((await p.ask('mark blend crossings')).ok,false);
 assert.equal(p.layers.length,1);
});
test('Refreshing zones replaces broken supply with only the remaining demand zone',async()=>{
 const p=zonePage();
 assert.equal((await p.ask('mark supply and demand')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,1);
 const original=p.layers[0];
 p.bars.push({time:p.bars.at(-1).time+3600,open:10,high:17,low:9,close:16});
 const review=await p.ask('review my zones');
 assert.match(review.text,/supply.*broken/i);
 const refresh=await p.ask('refresh my zones');
 assert.equal(refresh.ok,true,refresh.text);
 assert.equal(p.layers[0],original);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect').map(op=>op[2]),[92]);
});
test('Refresh undo restores prior geometry and a failed detach preserves the original',async()=>{
 for(const fail of [true,false]){
  const p=zonePage();await p.ask('mark supply and demand');await p.ask('approve drawing');
  const original=p.layers[0],detach=p.cx.series.detachPrimitive;
  assert.match((await p.ask('review my zones')).text,/waiting for the next bar/);
  p.bars.push({time:p.bars.at(-1).time+3600,open:10,high:17,low:9,close:16});
  await p.ask('refresh my zones');
  if(fail)p.cx.series.detachPrimitive=l=>{if(l===original)throw Error();detach(l)};
  assert.equal((await p.ask('approve drawing')).ok,!fail);
  if(!fail)assert.equal((await p.ask('undo saturn drawing')).ok,true);
  assert.deepEqual(p.layers,[original]);p.paint();
  assert.equal(p.ops.filter(op=>op[0]==='rect').length,2);
 }
});
test('Fibonacci comparison marks only levels within approved zones and preserves zones on undo',async()=>{
 const p=zonePage();
 assert.equal((await p.ask('mark supply and demand')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const zones=p.layers[0];
 const review=await p.ask('compare my zones with fibonacci');
 assert.match(review.text,/23\.6%/);
 assert.match(review.text,/78\.6%/);
 const preview=await p.ask('mark fibonacci levels in my zones');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,1);
 const approved=await p.ask('approve drawing');
 assert.equal(approved.ok,true,approved.text);
 assert.equal(p.layers.length,2);
 p.paint();
 const labels=p.ops.filter(op=>op[0]==='fillText').map(op=>op[1]);
 assert.equal(labels.length,2);
 assert.ok(labels.some(text=>text.includes('23.6%')));
 assert.ok(labels.some(text=>text.includes('78.6%')));
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],zones);
});
test('Single-zone comparison and linked marker safeguards',async()=>{
 const p=zonePage();await p.ask('mark supply');await p.ask('approve drawing');
 const review=await p.ask('compare my zones with fibonacci');
 assert.match(review.text,/supply 78\.6%/);assert.doesNotMatch(review.text,/demand/);
 await p.ask('mark fibonacci levels in my zones');
 Object.assign(p.bars.at(-1),{high:17,close:16});
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
 Object.assign(p.bars.at(-1),{high:11,close:10});
 await p.ask('mark fibonacci levels in my zones');await p.ask('approve drawing');
 assert.match((await p.ask('refresh my zones')).text,/Undo the linked/);
});
test('A combined supply, demand, Fibonacci and support map is reviewable and undoes as one drawing',async()=>{
 const p=zonePage();
 const preview=await p.ask('map supply and demand with fibonacci and support and resistance');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 for(const [op,count] of [['rect',2],['fillText',2],['lineTo',4]])
  assert.equal(p.ops.filter(item=>item[0]===op).length,count,op);
 const review=await p.ask('review my zones');
 assert.equal(review.ok,true,review.text);
 assert.match(review.text,/supply/i);
 assert.match(review.text,/demand/i);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Map refresh recalculates each component, preserves SR choice and refuses stale approval',async()=>{
 const p=zonePage(),q='map supply and demand with fibonacci and support and resistance';
 await p.ask(q);p.bars[52].high=16;
 assert.equal((await p.ask('approve drawing')).ok,false);
 await p.ask(q);await p.ask('approve drawing');
 assert.match((await p.ask('mark fibonacci levels in my zones')).text,/already in the zone map/);
 p.bars.push({time:p.bars.at(-1).time+3600,open:10,high:17,low:9,close:16.5});
 const refresh=await p.ask('refresh my zones');
 assert.match(refresh.text,/no confirmed supply/);
 assert.match(refresh.text,/support and resistance pair unavailable/);
 await p.ask('approve drawing');assert.equal(p.layers.length,1);
 p.paint();assert.equal(p.ops.filter(op=>op[0]==='rect').length,1);
 await p.ask('undo saturn drawing');p.ops.length=0;p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='rect').length,2);
});
test('Shortest complete zone map finds ten candles, renders both zones and labels, and undoes',async()=>{
 const p=zonePage();
 const preview=await p.ask('find the shortest complete zone map within 50 candles');
 assert.equal(preview.ok,true,preview.text);
 assert.match(preview.text,/\b10 candles\b/i);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='rect').length,2);
 assert.equal(p.ops.filter(op=>op[0]==='fillText').length,2);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Shortest complete zone map blocks stale approval if supply breaks',async()=>{
 const p=zonePage();
 const preview=await p.ask('find the shortest complete zone map within 50 candles');
 assert.equal(preview.ok,true,preview.text);
 Object.assign(p.bars.at(-1),{high:17,close:16});
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Refresh re-solves the original limit and never silently drops required components',async()=>{
 const p=zonePage();
 await p.ask('find the shortest complete zone map within 11 candles');await p.ask('approve drawing');
 const append=()=>p.bars.push({time:p.bars.at(-1).time+3600,open:10,high:11,low:9,close:10});
 append();assert.match((await p.ask('refresh my zones')).text,/11 candles/);
 await p.ask('approve drawing');const previous=p.layers[0];
 append();assert.equal((await p.ask('refresh my zones')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers[0],previous);
});
test('Missing supply prevents direct approval after an unsuccessful complete map search',async()=>{
 const p=zonePage();
 Object.assign(p.bars.at(-1),{high:17,close:16});
 const search=await p.ask('find the shortest complete zone map within 50 candles');
 assert.equal(search.ok,false,search.text);
 assert.match(search.text,/supply/i);
 assert.equal(p.layers.length,0);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Closest map after a broken supply zone requires its own preview and draws only demand',async()=>{
 const p=zonePage();
 Object.assign(p.bars.at(-1),{high:17,close:16});
 const search=await p.ask('find the shortest complete zone map within 50 candles');
 assert.equal(search.ok,false,search.text);
 assert.match(search.text,/supply/i);
 const preview=await p.ask('preview the closest map');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect').map(op=>op[2]),[92]);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Closest map offers expire and reject changed panels or revised geometry',async()=>{
 for(const mutate of [p=>p.env.now=()=>31000,p=>p.state.activeChart=2,p=>p.bars[55].low=4]){
  const p=zonePage();Object.assign(p.bars.at(-1),{high:17,close:16});
  await p.ask('find the shortest complete zone map');
  mutate(p);assert.equal((await p.ask('preview the closest map')).ok,false);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 }
});
function pairedZonePages(){
 const p=zonePage(),q=zonePage();
 p.state.layout=2;
 q.state.frame='4h';
 p.env.drawingChart=state=>state.activeChart===2?q.cx:p.cx;
 return {p,q};
}
test('Panel comparison draws both shared zones only on the active chart and supports undo',async()=>{
 const {p,q}=pairedZonePages();
 const review=await p.ask('compare zones with panel 2');
 assert.equal(review.ok,true,review.text);
 const preview=await p.ask('mark shared zones with panel 2');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 assert.equal(q.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 assert.equal(q.layers.length,0);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='rect').length,2);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
 assert.equal(q.layers.length,0);
});
test('Shared zones reject another market on the comparison panel',async()=>{
 const {p,q}=pairedZonePages();
 q.state.market='xag';
 assert.equal((await p.ask('compare zones with panel 2')).ok,false);
 assert.equal((await p.ask('mark shared zones with panel 2')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length+q.layers.length,0);
});
test('Shared zones reject approval after the comparison panel changes timeframe',async()=>{
 const {p,q}=pairedZonePages();
 const preview=await p.ask('mark shared zones with panel 2');
 assert.equal(preview.ok,true,preview.text);
 q.state.frame='30m';
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length+q.layers.length,0);
});
test('Shared zone anchors use the active timeframe, with fresh checks of the second panel',async()=>{
 const {p,q}=pairedZonePages();
 q.bars[52].open=13;
 for(const [i,b] of q.bars.entries())b.time=1700000000+i*14400;
 const preview=await p.ask('mark shared zones with panel 2');
 assert.match(preview.text,/shared supply 13 to 15/);
 q.bars[52].open=14;
 assert.equal((await p.ask('approve drawing')).ok,false);
 await p.ask('mark shared zones with panel 2');await p.ask('approve drawing');p.paint();
 assert.deepEqual(p.ops.filter(o=>o[0]==='rect')[0],['rect',52,85,448,1]);
 q.cx.visible=()=>false;assert.equal((await p.ask('refresh my zones')).ok,false);
 assert.equal(p.layers.length,1);
});
function consensusZonePages(){
 const p=zonePage(),q=zonePage(),r=zonePage();
 p.state.layout=3;
 q.state.frame='4h';
 r.state.frame='30m';
 Object.assign(r.bars.at(-1),{high:17,close:16});
 p.env.drawingChart=state=>[p.cx,q.cx,r.cx][state.activeChart-1];
 return {p,q,r};
}
test('Zone consensus marks both majority zones only on panel one despite broken supply on panel three',async()=>{
 const {p,q,r}=consensusZonePages();
 const review=await p.ask('review zone consensus');
 assert.equal(review.ok,true,review.text);
 const preview=await p.ask('mark zone consensus');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length+q.layers.length+r.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 assert.equal(q.layers.length+r.layers.length,0);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='rect').length,2);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length+q.layers.length+r.layers.length,0);
});
test('Zone consensus approval is blocked if a contributing panel changes interval',async()=>{
 const {p,q,r}=consensusZonePages();
 const preview=await p.ask('mark zone consensus');
 assert.equal(preview.ok,true,preview.text);
 r.state.frame='15m';
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length+q.layers.length+r.layers.length,0);
});
test('Consensus reports contributors, rejects repeated panels and respects the active chart',async()=>{
 const {p,q,r}=consensusZonePages();
 const result=await p.ask('review zone consensus');
 assert.match(result.text,/supply 12 to 15 on 2 of 3/);
 assert.match(result.text,/demand 5 to 8 on 3 of 3/);
 q.state.frame='1h';assert.equal((await p.ask('mark zone consensus')).ok,false);
 q.state.frame='4h';r.cx.replay=()=>true;assert.equal((await p.ask('mark zone consensus')).ok,false);
 r.cx.replay=()=>false;await p.ask('mark zone consensus');await p.ask('approve drawing');
 Object.assign(q.bars.at(-1),{high:17,close:16});
 const preview=await p.ask('refresh my zones');assert.match(preview.text,/no majority for supply/);
 await p.ask('approve drawing');p.paint();
 assert.equal(p.ops.filter(o=>o[0]==='rect').length,1);
});
test('Zone retests mark completed demand and supply rejections and undo preserves both zones',async()=>{
 const p=zonePage();
 assert.equal((await p.ask('mark supply and demand')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const zones=p.layers[0],time=p.bars.at(-1).time;
 p.bars.push(
  {time:time+3600,open:9,high:11,low:7,close:10},
  {time:time+7200,open:11,high:13,low:9,close:10},
  {time:time+10800,open:10,high:11,low:9,close:10}
 );
 const review=await p.ask('review zone retests');
 assert.equal(review.ok,true,review.text);
 assert.match(review.text,/demand/i);
 assert.match(review.text,/supply/i);
 const preview=await p.ask('mark zone retests');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,1);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,2);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='fillText').length,2);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],zones);
});
test('Retest approval rechecks completed history and ignores the forming candle',async()=>{
 const p=zonePage(),bars=p.bars;
 await p.ask('mark supply and demand');await p.ask('approve drawing');
 assert.equal((await p.ask('mark zone retests')).ok,false);
 for(const [open,high,low,close] of [[9,11,7,10],[11,13,9,10],[10,11,9,10]])bars.push({time:bars.at(-1).time+3600,open,high,low,close});
 await p.ask('mark zone retests');
 bars.at(-2).high=11;
 assert.equal((await p.ask('approve drawing')).ok,false);
 await p.ask('mark zone retests');bars.at(-1).high=14;
 assert.equal((await p.ask('approve drawing')).ok,true);
 p.paint();assert.equal(p.ops.filter(op=>op[0]==='fillText').length,1);
 assert.equal((await p.ask('mark zone retests')).ok,false);
 assert.equal((await p.ask('refresh my zones')).ok,false);
});
async function focusedDrawingPage(){
 const p=zonePage(),scale=p.cx.chart.timeScale();
 let range={from:0,to:59};
 scale.getVisibleLogicalRange=()=>({...range});
 scale.setVisibleLogicalRange=value=>{range={...value};};
 p.cx.chart.timeScale=()=>scale;
 assert.equal((await p.ask('draw a box around the last 12 candles')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const focus=await p.ask('focus on my last drawing');
 assert.equal(focus.ok,true,focus.text);
 assert.deepEqual(scale.getVisibleLogicalRange(),{from:46,to:59});
 return {p,scale};
}
test('Drawing focus zooms to the last box and restores the original chart view',async()=>{
 const {p,scale}=await focusedDrawingPage();
 const restored=await p.ask('restore my chart view');
 assert.equal(restored.ok,true,restored.text);
 assert.deepEqual(scale.getVisibleLogicalRange(),{from:0,to:59});
});
test('Drawing focus refuses to overwrite a later manual zoom',async()=>{
 const {p,scale}=await focusedDrawingPage();
 scale.setVisibleLogicalRange({from:22,to:53});
 const restored=await p.ask('restore my chart view');
 assert.equal(restored.ok,false,restored.text);
 assert.deepEqual(scale.getVisibleLogicalRange(),{from:22,to:53});
});
test('Restoring a chart accounts for earlier candles loaded during focus',async()=>{
 const {p,scale}=await focusedDrawingPage();
 p.bars.unshift({...p.bars[0],time:p.bars[0].time-3600});
 scale.setVisibleLogicalRange({from:47,to:60});
 assert.equal((await p.ask('restore my chart view')).ok,true);
 assert.deepEqual(scale.getVisibleLogicalRange(),{from:1,to:60});
 assert.equal((await p.ask('restore my chart view')).ok,false);
});
test('Focus keeps linked panels untouched and forgets old views after cleanup',async()=>{
 const {p,scale}=await focusedDrawingPage();
 p.state.layout=2;
 assert.equal((await p.ask('restore my chart view')).ok,false);
 p.state.layout=1;tasks.clearDrawings(p.env);
 assert.equal((await p.ask('restore my chart view')).ok,false);
 assert.deepEqual(scale.getVisibleLogicalRange(),{from:46,to:59});
});
async function inspectedCrossingPage(){
 const p=zonePage(),scale=p.cx.chart.timeScale();
 let range={from:0,to:59};
 scale.getVisibleLogicalRange=()=>({...range});
 scale.setVisibleLogicalRange=value=>{range={...value};};
 p.cx.chart.timeScale=()=>scale;
 p.bars.slice(-24).forEach((bar,i)=>{
  bar.close=i%2?11:9;
  bar.low=Math.min(bar.low,bar.close);
  bar.high=Math.max(bar.high,bar.close);
 });
 for(const command of ['create an indicator blending 60% ema 10 and 40% sma 20','approve drawing','mark blend crossings','approve drawing','inspect latest marker']){
  const result=await p.ask(command);
  assert.equal(result.ok,true,result.text);
 }
 assert.notDeepEqual(scale.getVisibleLogicalRange(),{from:0,to:59});
 return {p,scale};
}
test('Marker inspection steps backward and forward before restoring the original view',async()=>{
 const {p,scale}=await inspectedCrossingPage();
 const latest=scale.getVisibleLogicalRange();
 const previous=await p.ask('inspect previous marker');
 assert.equal(previous.ok,true,previous.text);
 assert.notDeepEqual(scale.getVisibleLogicalRange(),latest);
 const next=await p.ask('inspect next marker');
 assert.equal(next.ok,true,next.text);
 assert.deepEqual(scale.getVisibleLogicalRange(),latest);
 const restored=await p.ask('restore my chart view');
 assert.equal(restored.ok,true,restored.text);
 assert.deepEqual(scale.getVisibleLogicalRange(),{from:0,to:59});
});
test('Marker inspection stops stepping after a manual zoom',async()=>{
 const {p,scale}=await inspectedCrossingPage();
 scale.setVisibleLogicalRange({from:10,to:30});
 assert.equal((await p.ask('inspect previous marker')).ok,false);
 assert.deepEqual(scale.getVisibleLogicalRange(),{from:10,to:30});
});
test('Stepping past the latest marker or into revised history keeps the chart in place',async()=>{
 const {p,scale}=await inspectedCrossingPage(),focused=scale.getVisibleLogicalRange();
 assert.equal((await p.ask('inspect next marker')).ok,false);
 p.bars.at(-3).close=10;
 assert.equal((await p.ask('inspect previous marker')).ok,false);
 assert.deepEqual(scale.getVisibleLogicalRange(),focused);
 assert.equal((await p.ask('restore my chart view')).ok,true);
});
test('Zone rejection inspection identifies the side and returns to the full chart',async()=>{
 const p=zonePage(),bars=p.bars;
 let range={from:0,to:59};
 p.cx.chart.timeScale=()=>({getVisibleLogicalRange:()=>range,setVisibleLogicalRange:r=>range=r});
 await p.ask('mark supply and demand');await p.ask('approve drawing');
 for(const [open,high,low,close] of [[9,11,7,10],[11,13,9,10],[10,11,9,10]])bars.push({time:bars.at(-1).time+3600,open,high,low,close});
 await p.ask('mark zone retests');await p.ask('approve drawing');
 assert.match((await p.ask('inspect latest marker')).text,/supply rejection/);
 assert.match((await p.ask('inspect previous marker')).text,/demand rejection/);
 assert.equal((await p.ask('restore my chart view')).ok,true);
 assert.deepEqual(range,{from:0,to:59});
});
test('Marker outcome queries use completed follow-up candles without changing the inspected view',async()=>{
 const {p,scale}=await inspectedCrossingPage();
 const latest=scale.getVisibleLogicalRange();
 const unavailable=await p.ask('what happened after this marker');
 assert.equal(unavailable.ok,false,unavailable.text);
 assert.deepEqual(scale.getVisibleLogicalRange(),latest);
 for(let i=0;i<2;i++){
  const previous=await p.ask('inspect previous marker');
  assert.equal(previous.ok,true,previous.text);
 }
 const inspected=scale.getVisibleLogicalRange();
 const outcome=await p.ask('what happened after this marker over the next 2 candles');
 assert.equal(outcome.ok,true,outcome.text);
 for(const field of [/high/i,/low/i,/close/i])assert.match(outcome.text,field);
 assert.deepEqual(scale.getVisibleLogicalRange(),inspected);
 const comparison=await p.ask('compare marker outcomes over 2 candles');
 assert.equal(comparison.ok,true,comparison.text);
 assert.deepEqual(scale.getVisibleLogicalRange(),inspected);
});
test('Outcome comparison separates raw up and down moves and counts incomplete windows',async()=>{
 const {p,scale}=await inspectedCrossingPage();
 const summary=await p.ask('compare marker outcomes over 1 candle');
 assert.match(summary.text,/up markers • 10 samples, median price change -18.18%/);
 assert.match(summary.text,/down markers • 9 samples, median price change \+22.22%/);
 assert.match(summary.text,/Excluded 1 /);
 await p.ask('inspect previous marker');
 scale.setVisibleLogicalRange({from:0,to:59});
 assert.equal((await p.ask('what happened after this marker over the next 1 candle')).ok,false);
});
test('Volatility bands render three lines, support break review, reject duplicates and undo',async()=>{
 const p=zonePage();
 const command='create 20 candle volatility bands at 2.5 standard deviations';
 const preview=await p.ask(command);
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approved=await p.ask('approve drawing');
 assert.equal(approved.ok,true,approved.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='lineTo').length,120);
 const review=await p.ask('review band breaks');
 assert.equal(review.ok,true,review.text);
 assert.equal((await p.ask(command)).ok,false);
 assert.equal(p.layers.length,1);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Band breaks ignore the forming candle, mark a run once and undo independently',async()=>{
 const p=zonePage(),bars=p.bars;
 bars.forEach((b,i)=>Object.assign(b,{open:10,high:15,low:5,close:i===45||i===46||i===59?14:i===55?6:10}));
 await p.ask('create 20 candle volatility bands at 2 standard deviations');await p.ask('approve drawing');
 const review=await p.ask('review band breaks');
 assert.match(review.text,/upper breaks 1, lower breaks 1/);
 await p.ask('mark band breaks');await p.ask('approve drawing');p.paint();
 assert.deepEqual(p.ops.filter(o=>o[0]==='fillText').map(o=>o[2]),[45,55]);
 await p.ask('undo Saturn drawing');assert.equal(p.layers.length,1);
});
test('Fit volatility bands to two completed breaks and review the approved setting',async()=>{
 const p=zonePage();
 p.bars.forEach((b,i)=>Object.assign(b,{open:10,high:15,low:5,close:i===45||i===46||i===59?14:i===55?6:10}));
 const preview=await p.ask('fit 20 candle volatility bands to 2 breaks over 20 candles');
 assert.equal(preview.ok,true,preview.text);
 assert.match(preview.text,/\b2 standard deviations\b/i);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 const review=await p.ask('review band breaks');
 assert.match(review.text,/upper breaks 1, lower breaks 1/i);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('A flat series reports the closest break count without attaching volatility bands',async()=>{
 const p=zonePage();
 p.bars.forEach(b=>Object.assign(b,{open:10,high:15,low:5,close:10}));
 const result=await p.ask('fit 20 candle volatility bands to 2 breaks over 20 candles');
 assert.match(result.text,/closest/i);
 assert.match(result.text,/\b0 breaks?\b/i);
 assert.equal(p.layers.length,0);
});
test('Band fit checks the first independent window and stays fixed when additional candles arrive',async()=>{
 const p=zonePage(),bars=p.bars;
 bars.forEach((b,i)=>Object.assign(b,{open:10,high:15,low:5,close:i===45||i===46||i===59?14:i===55?6:10}));
 await p.ask('fit 20 candle volatility bands to 2 breaks over 20 candles');await p.ask('approve drawing');
 assert.match((await p.ask('check my band fit')).text,/0 of 20/);
 for(let i=0;i<20;i++)bars.push({time:bars.at(-1).time+3600,open:10,high:15,low:5,close:10});
 const outcome=await p.ask('check my band fit');
 assert.match(outcome.text,/fitted history 2, next 20 completed candles 1/);
 bars.push({...bars.at(-1),time:bars.at(-1).time+3600,close:14});
 assert.equal((await p.ask('check my band fit')).text,outcome.text);
 await p.ask('undo Saturn drawing');
 assert.equal((await p.ask('check my band fit')).ok,false);
});
test('Approval refuses a revised historical band fit',async()=>{
 const p=zonePage(),bars=p.bars;
 bars.forEach((b,i)=>Object.assign(b,{open:10,high:15,low:5,close:i===45||i===46||i===59?14:i===55?6:10}));
 await p.ask('fit 20 candle volatility bands to 2 breaks over 20 candles');
 bars.forEach(b=>b.close=10);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Confirmed trend line break draws one arrow and extension and undoes independently',async()=>{
 const p=drawingPage();
 const trend=await p.ask('draw a trend line through the last two swing highs over 12 candles');
 assert.equal(trend.ok,true,trend.text);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const original=p.layers[0];
 p.bars[11].close=25;
 p.bars.push({time:p.bars[11].time+3600,open:25,high:26,low:24,close:25});
 const review=await p.ask('review trend line breaks');
 assert.equal(review.ok,true,review.text);
 const markers=await p.ask('mark trend line breaks');
 assert.equal(markers.ok,true,markers.text);
 assert.equal(p.layers.length,1);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,2);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='fillText').length,1);
 assert.ok(p.ops.some(op=>op[0]==='lineTo'));
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],original);
});
test('Trend line markers ignore forming candles and block revised crossings',async()=>{
 const p=drawingPage();
 await p.ask('draw a trend line through the last two swing lows over 12 candles');await p.ask('approve drawing');
 p.bars[11].close=15;
 assert.equal((await p.ask('mark trend line breaks')).ok,false);
 p.bars.push({time:p.bars.at(-1).time+3600,open:15,close:14,high:16,low:13});
 assert.match((await p.ask('mark trend line breaks')).text,/1 completed cross below/);
 p.bars[11].close=20;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
});
test('Box breaks mark one outward run and a separate return while preserving the original box',async()=>{
 const p=zonePage();
 assert.equal((await p.ask('draw a box around the last 12 candles')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const original=p.layers[0],time=p.bars.at(-1).time;
 p.bars.push(
  {time:time+3600,open:10,high:17,low:9,close:16},
  {time:time+7200,open:16,high:18,low:15,close:17},
  {time:time+10800,open:17,high:18,low:12,close:13},
  {time:time+14400,open:13,high:14,low:10,close:11}
 );
 const review=await p.ask('review box breaks');
 assert.equal(review.ok,true,review.text);
 const arrows=[];
 for(const command of ['mark box breaks','mark returns into the box']){
  const preview=await p.ask(command);
  assert.equal(preview.ok,true,preview.text);
  const approved=await p.ask('approve drawing');
  assert.equal(approved.ok,true,approved.text);
  p.ops.length=0;
  p.paint();
  const markers=p.ops.filter(op=>op[0]==='fillText');
  assert.equal(markers.length,1);
  arrows.push(markers[0][1]);
 }
 assert.notEqual(arrows[0],arrows[1]);
 assert.equal(p.layers.length,3);
 await p.ask('undo Saturn drawing');
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],original);
});
test('Box returns require a completed return and an unchanged review',async()=>{
 const p=zonePage(),bars=p.bars;
 await p.ask('draw a box around the last 12 candles');await p.ask('approve drawing');
 for(const close of [16,17,13,10])bars.push({time:bars.at(-1).time+3600,open:10,high:18,low:9,close});
 const live=bars.pop();
 assert.equal((await p.ask('mark returns into the box')).ok,false);
 bars.push(live);await p.ask('mark returns into the box');
 bars.at(-2).close=17;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
});
test('Tightest historical range anchors at candle 42 and detects the following breakout',async()=>{
 const p=zonePage();
 p.bars.forEach((bar,i)=>{
  const narrow=i>=42&&i<=51;
  Object.assign(bar,{open:10,high:narrow?11:12,low:narrow?9:8,close:i===52?12:10});
 });
 const search=await p.ask('find the tightest 10 candle range in the last 50 candles');
 assert.equal(search.ok,true,search.text);
 const preview=await p.ask('draw the tightest 10 candle range in the last 50 candles');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect').map(op=>op[1]),[42]);
 const review=await p.ask('review box breaks');
 assert.equal(review.ok,true,review.text);
 assert.match(review.text,/above 1\b/i);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Range selection ignores a forming candle and approval recomputes the winner',async()=>{
 const p=zonePage(),bars=p.bars;
 bars.forEach((b,i)=>Object.assign(b,{open:10,high:i>=42&&i<=51?11:12,low:i>=42&&i<=51?9:8,close:i===52?12:10}));
 const query='find the tightest 10 candle range in the last 50 candles';
 const result=await p.ask(query);
 assert.match(result.text,/Subsequent breaks 1, returns 1/);
 bars.at(-1).high=99;
 assert.equal((await p.ask(query)).text,result.text);
 await p.ask(query.replace('find','draw'));
 bars[45].high=15;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Liquidity sweeps mark both completed reversals and ignore the forming candle',async()=>{
 const p=zonePage();
 p.bars.forEach((bar,i)=>Object.assign(bar,{open:10,high:i===42?13:i===59?15:11,low:i===48?7:9,close:10}));
 const review=await p.ask('review liquidity sweeps over the last 20 candles');
 assert.equal(review.ok,true,review.text);
 const preview=await p.ask('mark liquidity sweeps over the last 20 candles');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approved=await p.ask('approve drawing');
 assert.equal(approved.ok,true,approved.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='fillText').map(op=>op[2]).sort((a,b)=>a-b),[42,48]);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Two-sided sweeps stay separate from directional events in rendering and outcome comparisons',async()=>{
 const p=zonePage(),bars=p.bars;
 bars.forEach((b,i)=>Object.assign(b,{open:10,high:i===42?13:i===50?15:11,low:i===46?7:i===50?6:9,close:10}));
 await p.ask('mark liquidity sweeps over the last 20 candles');await p.ask('approve drawing');p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='fillText'&&op[1]==='◆').length,1);
 const review=await p.ask('compare marker outcomes');
 for(const group of ['high sweeps','low sweeps','two-sided sweeps'])assert.ok(review.text.includes(group+' • 1 sample'));
});
function openGapPage(){
 const p=zonePage();
 p.bars.forEach((bar,i)=>Object.assign(bar,i<51?{open:10,high:11,low:9,close:10}:
  i===51?{open:10,high:16,low:9,close:15}:{open:15,high:16,low:14,close:15}));
 return p;
}
test('Open fair value gap renders as a single rectangle and supports undo',async()=>{
 const p=openGapPage();
 const review=await p.ask('review fair value gaps');
 assert.equal(review.ok,true,review.text);
 const preview=await p.ask('mark fair value gaps');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approved=await p.ask('approve drawing');
 assert.equal(approved.ok,true,approved.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='rect').length,1);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('A closed candle filling a fair value gap invalidates the pending drawing',async()=>{
 const p=openGapPage();
 const preview=await p.ask('mark fair value gaps');
 assert.equal(preview.ok,true,preview.text);
 p.bars[58].low=10;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Re-marking partial fills replaces the snapshot and restores prior bounds on undo',async()=>{
 const p=openGapPage();
 await p.ask('mark fair value gaps');await p.ask('approve drawing');
 const first=p.layers[0];p.bars[58].low=13;
 assert.match((await p.ask('mark fair value gaps')).text,/11 to 13/);
 await p.ask('approve drawing');assert.equal(p.layers.length,1);
 p.paint();assert.deepEqual(p.ops.find(op=>op[0]==='rect'),['rect',52,87,448,2]);
 await p.ask('undo saturn drawing');assert.equal(p.layers[0],first);
});
test('Regression channel draws three lines despite a forming close change and supports undo',async()=>{
 const p=zonePage();
 const review=await p.ask('review regression channel');
 assert.equal(review.ok,true,review.text);
 const preview=await p.ask('draw regression channel');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 p.bars.at(-1).close=11;
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='lineTo').length,3);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Regression channel approval fails if a completed candle close changes',async()=>{
 const p=zonePage();
 const preview=await p.ask('draw regression channel');
 assert.equal(preview.ok,true,preview.text);
 p.bars.at(-2).close=11;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Original regression channel checks later closes without fitting them again',async()=>{
 const p=zonePage(),bars=p.bars;
 await p.ask('draw regression channel');await p.ask('approve drawing');
 assert.equal((await p.ask('check my regression channel')).ok,false);
 bars.at(-1).high=15;bars.at(-1).close=14;for(const close of [6,10,11])bars.push({time:bars.at(-1).time+3600,open:10,high:15,low:5,close});
 assert.match((await p.ask('check my regression channel')).text,/above 1, inside 1, below 1/);
 bars[52].close=10;
 assert.equal((await p.ask('check my regression channel')).ok,false);
});
test('Drawing list can isolate the first box, reject an invalid number and restore all layers',async()=>{
 const p=zonePage();
 for(const command of ['draw a box around the last 12 candles','approve drawing','mark supply and demand','approve drawing']){
  const result=await p.ask(command);
  assert.equal(result.ok,true,result.text);
 }
 assert.equal(p.layers.length,2);
 const list=await p.ask('list my drawings');
 assert.equal(list.ok,true,list.text);
 assert.match(list.text,/box/i);
 const rectangles=()=>{
  p.ops.length=0;
  const context={};
  for(const k of ['save','beginPath','moveTo','lineTo','rect','fillRect','stroke','restore','fillText'])
   context[k]=(...args)=>p.ops.push([k,...args]);
  for(const layer of p.layers)for(const pane of layer.paneViews())
   pane.renderer()?.draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
  return p.ops.filter(op=>op[0]==='rect');
 };
 assert.equal(rectangles().length,3);
 const isolated=await p.ask('isolate drawing 1');
 assert.equal(isolated.ok,true,isolated.text);
 assert.deepEqual(rectangles().map(op=>op[1]),[48]);
 assert.equal((await p.ask('isolate drawing 3')).ok,false);
 assert.deepEqual(rectangles().map(op=>op[1]),[48]);
 const shown=await p.ask('show all my drawings');
 assert.equal(shown.ok,true,shown.text);
 assert.equal(rectangles().length,3);
});
test('Isolation rolls back failed repaints and keeps drawings on other timeframes untouched',async()=>{
 const p=zonePage();
 for(const command of ['mark supply','approve drawing','mark demand','approve drawing'])await p.ask(command);
 p.layers[1].attached({requestUpdate(){throw Error('offline')}});
 assert.equal((await p.ask('isolate drawing 1')).ok,false);
 p.paint();assert.ok(p.ops.length);
 p.layers[1].detached();
 await p.ask('isolate drawing 1');
 assert.equal((await p.ask('undo Saturn drawing')).ok,false);
 p.state.frame='4h';assert.doesNotMatch((await p.ask('list my drawings')).text,/demand/i);
 await p.ask('show all my drawings');
 p.state.frame='1h';assert.match((await p.ask('list my drawings')).text,/hidden/);
 await p.ask('show all my drawings');assert.equal((await p.ask('undo Saturn drawing')).ok,true);
});
test('Removing a numbered drawing requires approval and restoration preserves logical order',async()=>{
 const p=zonePage();
 for(const command of ['draw a box around the last 12 candles','approve drawing','mark supply and demand','approve drawing']){
  const result=await p.ask(command);
  assert.equal(result.ok,true,result.text);
 }
 const zones=p.layers[1];
 const before=await p.ask('list my drawings');
 assert.ok(before.text.search(/box/i)>=0);
 const preview=await p.ask('remove drawing 1');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,2);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],zones);
 assert.doesNotMatch((await p.ask('list my drawings')).text,/box/i);
 const restored=await p.ask('restore removed drawing');
 assert.equal(restored.ok,true,restored.text);
 assert.equal(p.layers.length,2);
 const after=await p.ask('list my drawings');
 assert.equal(after.text,before.text);
});
test('Numbered removal protects source zones with linked Fibonacci markers',async()=>{
 const p=zonePage();
 for(const command of ['mark supply and demand','approve drawing','mark fibonacci levels in my zones','approve drawing']){
  const result=await p.ask(command);
  assert.equal(result.ok,true,result.text);
 }
 const removal=await p.ask('remove drawing 1');
 assert.equal(removal.ok,false,removal.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,2);
});
test('Removal expires and respects linked indicators and session boundaries',async()=>{
 const {p}=await inspectedCrossingPage();
 assert.match((await p.ask('remove drawing 1')).text,/linked drawings first.*2/);
 await p.ask('remove drawing 2');p.env.now=()=>31000;
 assert.equal((await p.ask('approve drawing')).ok,false);
 await p.ask('remove drawing 2');await p.ask('approve drawing');
 assert.equal(p.layers.length,1);p.env.now=()=>151000;
 assert.equal((await p.ask('restore removed drawing')).ok,false);
 await p.ask('remove drawing 1');await p.ask('approve drawing');
 tasks.clearDrawings(p.env);
 assert.equal((await p.ask('restore removed drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
async function panelBoxCopyPreview(){
 const {p,q}=pairedZonePages();
 assert.equal(p.state.activeChart,1);
 assert.equal((await p.ask('draw a box around the last 12 candles')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const source=p.layers[0];
 p.cx.interval=()=>'1h';
 p.state.activeChart=2;
 p.state.frame='4h';
 q.bars[52].high=22;
 const preview=await p.ask('apply drawing 1 from panel 1 here');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(q.layers.length,0);
 return {p,q,source};
}
test('Panel drawing copy recalculates box prices from destination bars and undo retains the source',async()=>{
 const {p,q,source}=await panelBoxCopyPreview();
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(q.layers.length,1);
 q.paint();
 assert.deepEqual(q.ops.filter(op=>op[0]==='rect').map(op=>op[2]),[78]);
 await p.ask('undo Saturn drawing');
 assert.equal(q.layers.length,0);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],source);
});
test('Panel drawing copy refuses approval after a source timeframe change',async()=>{
 const {p,q,source}=await panelBoxCopyPreview();
 p.cx.interval=()=>'30m';
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(q.layers.length,0);
 assert.equal(p.layers[0],source);
});
test('Panel transfer checks destination changes and rejects search-specific settings',async()=>{
 const {p,q}=await panelBoxCopyPreview();q.bars[52].high=25;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(q.layers.length,0);
 p.state.activeChart=1;p.state.frame='1h';
 await p.ask('draw the tightest 10 candle range in the last 50 candles');
 assert.equal((await p.ask('approve drawing')).ok,true);
 p.state.activeChart=2;p.state.frame='4h';
 assert.match((await p.ask('apply drawing 2 from panel 1 here')).text,/specific search/);
});
async function savedBoxPreset(){
 const p=zonePage();
 for(const command of ['draw a box around the last 12 candles','approve drawing','save drawing 1 as preset 1','undo Saturn drawing']){
  const result=await p.ask(command);
  assert.equal(result.ok,true,result.text);
 }
 assert.equal(p.layers.length,0);
 return p;
}
test('Drawing preset reapplies box geometry to new market prices until explicitly forgotten',async()=>{
 const p=await savedBoxPreset();
 const list=await p.ask('list drawing presets');
 assert.equal(list.ok,true,list.text);
 assert.match(list.text,/box/i);
 p.state.market='xag';
 p.bars[52].high=22;
 const preview=await p.ask('apply drawing preset 1');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approved=await p.ask('approve drawing');
 assert.equal(approved.ok,true,approved.text);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect').map(op=>op[2]),[78]);
 assert.equal((await p.ask('forget drawing preset 1')).ok,true);
 await p.ask('undo Saturn drawing');
 assert.equal((await p.ask('apply drawing preset 1')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Drawing presets are private to one environment and cleared with drawings',async()=>{
 const p=await savedBoxPreset(),other=zonePage();
 assert.equal((await other.ask('apply drawing preset 1')).ok,false);
 assert.doesNotMatch((await other.ask('list drawing presets')).text,/box/i);
 assert.match((await p.ask('list drawing presets')).text,/box/i);
 tasks.clearDrawings(p.env);
 assert.equal((await p.ask('apply drawing preset 1')).ok,false);
 assert.doesNotMatch((await p.ask('list drawing presets')).text,/box/i);
});
test('Custom blend presets retain only settings and reject accidental replacement',async()=>{
 const p=zonePage();
 await p.ask('blend 60 percent ema 10 and 40 percent sma 20');await p.ask('approve drawing');
 await p.ask('save drawing 1 as preset 2');await p.ask('mark supply');await p.ask('approve drawing');
 assert.equal((await p.ask('save drawing 2 as preset 2')).ok,false);
 const list=await p.ask('list drawing presets');
 assert.match(list.text,/60% EMA 10 \+ 40% SMA 20/);
 assert.doesNotMatch(list.text,/xau|supply/i);
 p.state.frame='4h';await p.ask('apply drawing preset 2');await p.ask('approve drawing');
 p.paint();assert.equal(p.ops.filter(o=>o[0]==='lineTo').length,40);
});
async function savedBoxAndZones(){
 const p=await savedBoxPreset();
 for(const command of ['mark supply and demand','approve drawing','save drawing 1 as preset 2','undo Saturn drawing']){
  const result=await p.ask(command);
  assert.equal(result.ok,true,result.text);
 }
 assert.equal(p.layers.length,0);
 return p;
}
test('Drawing preset pair previews without changes, paints three rectangles together and undoes once',async()=>{
 const p=await savedBoxAndZones();
 const preview=await p.ask('apply drawing presets 1 and 2 together');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='rect').length,3);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Drawing preset pair rejects a missing slot without applying the other preset',async()=>{
 const p=await savedBoxPreset();
 assert.equal((await p.ask('apply drawing presets 1 and 2 together')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Drawing preset pair rejects the entire approval after the box high changes',async()=>{
 const p=await savedBoxAndZones();
 const preview=await p.ask('apply drawing presets 1 and 2 together');
 assert.equal(preview.ok,true,preview.text);
 p.bars[52].high=22;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Grouped presets fail together if one becomes unavailable or is already present',async()=>{
 const p=await savedBoxAndZones();
 const command='apply drawing presets 1 and 2 together';
 await p.ask(command);p.bars.forEach(b=>Object.assign(b,{open:10,high:12,low:8,close:10}));
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
 await p.ask('apply drawing preset 1');await p.ask('approve drawing');
 assert.equal((await p.ask(command)).ok,false);assert.equal(p.layers.length,1);
});
test('Checking drawing presets reports an unavailable zone preset and previews only the usable box',async()=>{
 const p=await savedBoxAndZones();
 p.bars.forEach(bar=>Object.assign(bar,{open:10,high:11,low:9,close:10}));
 const check=await p.ask('check drawing presets');
 assert.match(check.text,/preset 2[^\n]*unavailable/i);
 assert.equal(p.layers.length,0);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
 const preview=await p.ask('preview available presets');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect').map(op=>op[1]),[48]);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Availability excludes duplicates and components already grouped',async()=>{
 const p=await savedBoxAndZones();
 await p.ask('apply drawing preset 1');await p.ask('approve drawing');
 await p.ask('save drawing 1 as preset 3');await p.ask('undo saturn drawing');
 assert.match((await p.ask('check drawing presets')).text,/Preset 3 skipped/);
 assert.match((await p.ask('preview available presets')).text,/Using presets 1, 2 • skipping 3/);
 await p.ask('approve drawing');
 assert.equal((await p.ask('preview available presets')).ok,false);
 assert.equal((await p.ask('apply drawing preset 1')).ok,false);
 assert.equal(p.layers.length,1);
});
test('Fitting drawing presets respects line budgets and required zone selections',async()=>{
 const p=await savedBoxAndZones();
 for(const [command,count] of [['fit drawing presets to 4 lines',1],['fit drawing presets to 8 lines including preset 2',2]]){
  const preview=await p.ask(command);
  assert.equal(preview.ok,true,preview.text);
  assert.equal(p.layers.length,0);
  const approval=await p.ask('approve drawing');
  assert.equal(approval.ok,true,approval.text);
  assert.equal(p.layers.length,1);
  p.ops.length=0;
  p.paint();
  assert.equal(p.ops.filter(op=>op[0]==='rect').length,count,command);
  await p.ask('undo Saturn drawing');
  assert.equal(p.layers.length,0);
 }
});
test('Fitting drawing presets cannot silently drop required zones under a four-line budget',async()=>{
 const p=await savedBoxAndZones();
 const preview=await p.ask('fit drawing presets to 4 lines including preset 2');
 assert.equal(preview.ok,false,preview.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
function historicalSlicePage(){
 const p=drawingPage(),scale=p.cx.chart.timeScale();
 p.bars[5].low=18;
 const range={from:p.bars[1].time,to:p.bars[10].time};
 scale.getVisibleRange=()=>({...range});
 p.cx.chart.timeScale=()=>scale;
 return {p,range};
}
test('Visible drawings use the inclusive historical chart slice and undo independently',async()=>{
 for(const command of ['box the visible candles','mark visible highs and lows','draw Fibonacci on visible candles']){
  const {p}=historicalSlicePage();
  const preview=await p.ask(command);
  assert.equal(preview.ok,true,preview.text);
  assert.equal(p.layers.length,0);
  const approval=await p.ask('approve drawing');
  assert.equal(approval.ok,true,approval.text);
  assert.equal(p.layers.length,1);
  p.paint();
  if(command.startsWith('box'))assert.deepEqual(p.ops.find(op=>op[0]==='rect'),['rect',1,73,9,12]);
  else if(command.startsWith('mark'))assert.deepEqual(p.ops.filter(op=>op[0]==='lineTo').map(op=>op[2]).sort((a,b)=>a-b),[73,85]);
  else assert.equal(p.ops.filter(op=>op[0]==='fillText').length,7);
  await p.ask('undo Saturn drawing');
  assert.equal(p.layers.length,0);
 }
});
test('Visible drawing approval refuses a changed range after panning',async()=>{
 const {p,range}=historicalSlicePage();
 const preview=await p.ask('box the visible candles');
 assert.equal(preview.ok,true,preview.text);
 range.from=p.bars[0].time;
 range.to=p.bars[9].time;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Visible drawings reject unavailable ranges and short historical slices',async()=>{
 const p=drawingPage();
 assert.equal((await p.ask('box the visible candles')).ok,false);
 const {p:q,range}=historicalSlicePage();
 range.to=q.bars[9].time;
 assert.equal((await q.ask('draw Fibonacci on visible candles')).ok,false);
 range.to=q.bars[4].time;
 assert.equal((await q.ask('mark visible highs and lows')).ok,false);
 assert.equal(q.layers.length,0);
});
test('Visible Fibonacci extensions project four labeled levels from the earlier low to the later high',async()=>{
 const {p}=historicalSlicePage();
 p.bars[2].low=15;
 const preview=await p.ask('draw Fibonacci extensions on visible candles');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 const labels=p.ops.filter(op=>op[0]==='fillText').map(op=>op[1]);
 assert.equal(labels.length,4);
 for(const label of ['127.2%','161.8%','200%','261.8%'])assert.ok(labels.some(text=>text.includes(label)),label);
 const lines=p.ops.filter(op=>op[0]==='lineTo');
 for(const ratio of [1.272,1.618,2,2.618])
  assert.ok(lines.some(op=>Math.abs(op[2]-(100-(15+12*ratio)))<1e-8),String(ratio));
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Visible Fibonacci extensions cannot be approved after a pan',async()=>{
 const {p,range}=historicalSlicePage();
 p.bars[2].low=15;
 const preview=await p.ask('draw Fibonacci extensions on visible candles');
 assert.equal(preview.ok,true,preview.text);
 range.from=p.bars[0].time;
 range.to=p.bars[9].time;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Fibonacci extensions reject ambiguous high and low on the same candle',async()=>{
 const p=drawingPage();
 assert.equal((await p.ask('draw Fibonacci extensions over 12 candles')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('Extensions contribute only visible prices to autoscaling and fit a preset line limit',async()=>{
 const {p,range}=historicalSlicePage();
 p.bars[11].low=19;
 const preview=await p.ask('draw Fibonacci extensions over 12 candles');
 assert.ok(preview.ok,preview.text);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.ok((await p.ask('save drawing 1 as preset 1')).ok);
 await p.ask('undo Saturn drawing');
 assert.equal((await p.ask('fit drawing presets to 3 lines')).ok,false);
 assert.ok((await p.ask('fit drawing presets to 4 lines')).ok);
 assert.ok((await p.ask('approve drawing')).ok);
 const scale=p.layers[0].autoscaleInfo;
 assert.deepEqual(scale().priceRange,{minValue:15+14*1.272,maxValue:15+14*2.618});
 range.to=p.bars[1].time;
 assert.equal(scale(),null);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Adaptive moving average starts after five candles, follows new bars and reapplies from a preset',async()=>{
 const p=drawingPage();
 const preview=await p.ask('create an adaptive moving average over 5 candles with fast 2 and slow 20');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 p.paint();
 assert.equal(p.ops.find(op=>op[0]==='moveTo')[1],5);
 assert.equal(p.ops.filter(op=>op[0]==='lineTo').at(-1)[1],11);
 p.bars.push({time:p.bars.at(-1).time+3600,open:20,high:24,low:19,close:23});
 p.ops.length=0;
 p.paint();
 const latest=p.ops.filter(op=>op[0]==='lineTo').at(-1);
 assert.equal(latest[1],12);
 assert.ok(latest[2]<80);
 assert.equal((await p.ask('save drawing 1 as preset 1')).ok,true);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
 assert.equal((await p.ask('apply drawing preset 1')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,1);
 p.ops.length=0;
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='lineTo').at(-1),latest);
});
test('Adaptive moving average rejects approval after a closing price revision',async()=>{
 const p=drawingPage();
 const preview=await p.ask('create an adaptive moving average over 5 candles with fast 2 and slow 20');
 assert.equal(preview.ok,true,preview.text);
 p.bars.at(-2).close=21;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
function repeatedLevelPage(){
 const p=drawingPage();
 for(const i of [2,8])Object.assign(p.bars[i],{high:27,low:13});
 return p;
}
test('Repeated support and resistance use three confirmed touches and exclude the forming candle',async()=>{
 const p=repeatedLevelPage();
 const review=await p.ask('review repeated support and resistance over 11 candles with 3 touches');
 assert.equal(review.ok,true,review.text);
 assert.equal(p.layers.length,0);
 assert.equal((await p.ask('approve drawing')).ok,false);
 const preview=await p.ask('mark repeated support and resistance over 11 candles with 3 touches');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,0);
 Object.assign(p.bars.at(-1),{high:31,low:8});
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 p.paint();
 assert.equal(p.ops.filter(op=>op[0]==='fillText').length,2);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('Repeated level approval fails when a revised pivot loses the third touch',async()=>{
 const p=repeatedLevelPage();
 const preview=await p.ask('mark repeated support and resistance over 11 candles with 3 touches');
 assert.equal(preview.ok,true,preview.text);
 Object.assign(p.bars[8],{high:24,low:16});
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
async function confirmedFlipPage(completed=true){
 const p=repeatedLevelPage();
 const levels=await p.ask('mark repeated support and resistance over 11 candles with 3 touches');
 assert.equal(levels.ok,true,levels.text);
 assert.equal((await p.ask('approve drawing')).ok,true);
 p.bars[11].close=28;
 const time=p.bars[11].time;
 p.bars.push({time:time+3600,open:28,high:29,low:27,close:28});
 if(completed)p.bars.push({time:time+7200,open:28,high:30,low:28,close:29});
 return p;
}
test('Level flips confirm the completed resistance retest and undo preserves repeated levels',async()=>{
 const p=await confirmedFlipPage(),source=p.layers[0];
 const review=await p.ask('review level flips');
 assert.equal(review.ok,true,review.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 const preview=await p.ask('mark level flips');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length,1);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,2);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='fillText').map(op=>[op[1],op[2]]),[['▲',12]]);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],source);
});
test('Level flips cannot mark an unfinished retest',async()=>{
 const p=await confirmedFlipPage(false);
 assert.equal((await p.ask('mark level flips')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
});
test('Level flips reject a revised original pivot before approval',async()=>{
 const p=await confirmedFlipPage();
 const preview=await p.ask('mark level flips');
 assert.equal(preview.ok,true,preview.text);
 p.bars[8].high=24;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
});
test('Parallel channels from swing highs or lows extend three rails to the last completed candle',async()=>{
 for(const side of ['highs','lows']){
  const p=drawingPage();
  Object.assign(p.bars[10],{high:21,low:19});
  const preview=await p.ask('draw a parallel channel from swing '+side+' over 11 candles');
  assert.equal(preview.ok,true,preview.text);
  assert.equal(p.layers.length,0);
  const approval=await p.ask('approve drawing');
  assert.equal(approval.ok,true,approval.text);
  assert.equal(p.layers.length,1);
  p.paint();
  assert.deepEqual(p.ops.filter(op=>op[0]==='moveTo').map(op=>op[1]),[5,5,5]);
  assert.deepEqual(p.ops.filter(op=>op[0]==='lineTo').map(op=>op[1]),[10,10,10]);
  assert.equal(p.ops.filter(op=>op[0]==='stroke').length,3);
  await p.ask('undo Saturn drawing');
  assert.equal(p.layers.length,0);
 }
});
test('Parallel channel refuses approval when the revised completed high breaches the upper rail',async()=>{
 const p=drawingPage();
 Object.assign(p.bars[10],{high:21,low:19});
 const preview=await p.ask('draw a parallel channel from swing highs over 11 candles');
 assert.equal(preview.ok,true,preview.text);
 p.bars[10].high=23;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
async function channelReturnPage(){
 const p=drawingPage();
 Object.assign(p.bars[10],{high:21,low:19});
 const preview=await p.ask('draw a parallel channel from swing highs over 11 candles');
 assert.equal(preview.ok,true,preview.text);
 assert.equal((await p.ask('approve drawing')).ok,true);
 p.bars[11].close=24;
 const time=p.bars[11].time;
 p.bars.push({time:time+3600,open:24,high:25,low:18,close:19},
  {time:time+7200,open:19,high:20,low:18,close:19});
 return p;
}
test('Parallel channel review separates breakout and return markers and undo retains the channel',async()=>{
 const p=await channelReturnPage(),source=p.layers[0];
 const review=await p.ask('review parallel channel');
 assert.equal(review.ok,true,review.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 for(const [command,arrow,x] of [['mark channel breaks','▲',11],['mark channel returns','▼',12]]){
  const preview=await p.ask(command);
  assert.equal(preview.ok,true,preview.text);
  const approved=await p.ask('approve drawing');
  assert.equal(approved.ok,true,approved.text);
  p.ops.length=0;
  p.paint();
  assert.deepEqual(p.ops.filter(op=>op[0]==='fillText').map(op=>[op[1],op[2]]),[[arrow,x]]);
 }
 assert.equal(p.layers.length,3);
 await p.ask('undo Saturn drawing');
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],source);
});
test('Parallel channel break markers reject source revisions during approval',async()=>{
 const p=await channelReturnPage();
 const preview=await p.ask('mark channel breaks');
 assert.equal(preview.ok,true,preview.text);
 p.bars[5].high=29;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
});
function pairedGapPages(){
 const {p,q}=pairedZonePages();
 const fixture=openGapPage();
 for(const page of [p,q]){
  page.bars.forEach((bar,i)=>{
   const template=fixture.bars[Math.max(0,i-5)];
   Object.assign(bar,template,{time:bar.time});
   if(page===q&&i<56)bar.high=12;
   if(page===q&&i>56)bar.low=15;
  });
 }
 return {p,q};
}
test('Shared fair value gaps draw only the intersection across timeframes and undo on the active panel',async()=>{
 const {p,q}=pairedGapPages();
 const review=await p.ask('compare fair value gaps with panel 2 over 5 candles');
 assert.equal(review.ok,true,review.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 const preview=await p.ask('mark shared gaps with panel 2 over 5 candles');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length+q.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 assert.equal(q.layers.length,0);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect').map(op=>[op[2],op[4]]),[[86,2]]);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length+q.layers.length,0);
});
test('Shared fair value gaps reject approval when a completed peer candle fills the gap',async()=>{
 const {p,q}=pairedGapPages();
 const preview=await p.ask('mark shared gaps with panel 2 over 5 candles');
 assert.equal(preview.ok,true,preview.text);
 q.bars[58].low=10;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length+q.layers.length,0);
});
function consensusGapPages(){
 const {p,q}=pairedGapPages(),r=zonePage();
 p.state.layout=3;
 r.state.frame='30m';
 r.bars.forEach(bar=>Object.assign(bar,{open:10,high:11,low:9,close:10}));
 p.env.drawingChart=state=>[p.cx,q.cx,r.cx][state.activeChart-1];
 return {p,q,r};
}
test('Gap consensus previews the active majority intersection and undoes on the active panel',async()=>{
 const {p,q,r}=consensusGapPages();
 const review=await p.ask('review gap consensus over 5 candles');
 assert.equal(review.ok,true,review.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 const preview=await p.ask('mark gap consensus over 5 candles');
 assert.equal(preview.ok,true,preview.text);
 assert.equal(p.layers.length+q.layers.length+r.layers.length,0);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,true,approval.text);
 assert.equal(p.layers.length,1);
 assert.equal(q.layers.length+r.layers.length,0);
 p.paint();
 assert.deepEqual(p.ops.filter(op=>op[0]==='rect').map(op=>[op[2],op[4]]),[[86,2]]);
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length+q.layers.length+r.layers.length,0);
});
test('Gap consensus rejects approval if the supporting panel loses its gap',async()=>{
 const {p,q,r}=consensusGapPages();
 const preview=await p.ask('mark gap consensus over 5 candles');
 assert.equal(preview.ok,true,preview.text);
 q.bars[58].low=10;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length+q.layers.length+r.layers.length,0);
});
test('Gap consensus cannot mark an overlap found only on the two other panels',async()=>{
 const {p,q,r}=consensusGapPages();
 r.bars.splice(0,r.bars.length,...structuredClone(p.bars));
 p.bars.forEach(bar=>Object.assign(bar,{open:10,high:11,low:9,close:10}));
 assert.equal((await p.ask('mark gap consensus over 5 candles')).ok,false);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length+q.layers.length+r.layers.length,0);
});
async function filledGapPage(){
 const p=openGapPage();
 assert.equal((await p.ask('mark fair value gaps')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const time=p.bars[59].time;
 p.bars[59].low=13;
 p.bars.push({time:time+3600,open:15,high:16,low:10,close:12},
  {time:time+7200,open:12,high:13,low:11,close:12});
 return p;
}
test('Gap fill review distinguishes the first touch and complete fill while undo preserves the gap',async()=>{
 const p=await filledGapPage(),source=p.layers[0];
 const review=await p.ask('review gap fills');
 assert.equal(review.ok,true,review.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 for(const [command,index] of [['mark first gap touches',59],['mark completed gap fills',60]]){
  const preview=await p.ask(command);
  assert.equal(preview.ok,true,preview.text);
  const approval=await p.ask('approve drawing');
  assert.equal(approval.ok,true,approval.text);
  p.ops.length=0;
  p.paint();
  assert.deepEqual(p.ops.filter(op=>op[0]==='fillText').map(op=>op[2]),[index]);
 }
 assert.equal(p.layers.length,3);
 await p.ask('undo Saturn drawing');
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],source);
});
test('Gap fill approval rejects a revision to the original gap',async()=>{
 const p=await filledGapPage();
 const preview=await p.ask('mark completed gap fills');
 assert.equal(preview.ok,true,preview.text);
 p.bars[52].low=10;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
});
test('Gap drawings cannot be replaced under linked touch markers',async()=>{
 const p=await filledGapPage();
 await p.ask('mark first gap touches');
 assert.equal((await p.ask('approve drawing')).ok,true);
 const result=await p.ask('mark fair value gaps');
 assert.equal(result.ok,false);
 assert.match(result.text,/linked gap markers/i);
 assert.equal(p.layers.length,2);
});
