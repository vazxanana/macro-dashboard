import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');

function drawingPage(){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const layers=[],ops=[];
 const bars=[1,1,5,1,1,7,1,1,4,1,1,9].map((width,i)=>({
  time:1700000000+i*3600,open:20,close:20,high:20+width,low:20-width
 }));
 const cx={
  market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>({timeToCoordinate:time=>(time-1700000000)/3600})},
  series:{
   attachPrimitive:layer=>layers.push(layer),
   detachPrimitive:layer=>{const i=layers.indexOf(layer);if(i>=0)layers.splice(i,1);},
   priceToCoordinate:price=>100-price
  }
 };
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const ask=text=>tasks.run(tasks.planContext(text,env)||tasks.plan(text),env);
 const context={};
 for(const key of ['save','beginPath','moveTo','lineTo','rect','fillRect','stroke','restore','fillText'])
  context[key]=(...args)=>ops.push([key,...args]);
 const paint=()=>{
  for(const layer of layers)for(const pane of layer.paneViews())
   pane.renderer()?.draw({useMediaCoordinateSpace:draw=>draw({context,mediaSize:{width:500}})});
 };
 return {ask,paint,ops,state,cx,bars,layers,env};
}

import {talk35} from './helpers/talk.mjs';
async function setup(t){
 const p=drawingPage();let now=1000;
 const a=await talk35(false,{speechChart:()=>p.state,receipt:p.ask,setup:w=>{w.Date=class extends Date{static now(){return now}}}});
 t.after(()=>a.live.dispose());return {...p,...a,advance:ms=>now+=ms};
}
const box='draw a box around the last 12 candles',mid='create a 5-candle range midpoint indicator';
const missing=box+' then create a [unclear] candle range midpoint indicator';
const preview='preview drawings';
test('keep a box when the midpoint count is missing and require separate drawing approval',async t=>{
 const p=await setup(t);
 assert.match(await p.voice(missing),/Drawing 2.*range midpoint.*5 to 300/);
 assert.match(await p.voice('what did you hear'),/kept range box, 12/);
 assert.match(await p.voice('five candles'),/range box, 12.*midpoint, 5/);
 await p.voice('yes');await p.voice('approve drawing');assert.deepEqual(p.asked,[]);
 const result=await p.voice(preview);assert.match(result,/approval command|approve drawing/i);
 assert.equal(p.layers.length,0);assert.equal(p.asked.length,1);
 assert.ok((await p.ask('approve drawing')).ok);p.paint();assert.equal(p.layers.length,1);
 assert.ok(p.ops.some(x=>x[0]==='rect'));assert.ok(p.ops.some(x=>x[0]==='lineTo'));
 await p.ask('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('fill two gaps in order, edit a previous count and undo without submitting',async t=>{
 const p=await setup(t);assert.match(await p.voice(missing.replace('12','[noise]')),/Drawing 1/);
 assert.match(await p.voice('twelve'),/Drawing 2/);
 assert.match(await p.voice('5 candles'),/midpoint, 5/);
 assert.match(await p.voice('change the first drawing to ten candles'),/box, 10/);
 assert.match(await p.voice('undo that'),/box, 12/);
 assert.deepEqual(p.asked,[]);await p.voice(preview);assert.equal(p.asked.length,1);
});
test('convert spoken windows for a full five-part draft',async t=>{
 const p=await setup(t);
 const r=await p.voice('draw a box around the last twenty candles then mark the highs and lows of the last thirty candles then mark supply and demand over forty candles then draw fibonacci retracement over the last sixty candles then draw a trend line through the last two swing lows over fifty candles');
 assert.match(r,/box, 20.*highs and lows, 30.*supply and demand, 40.*retracement, 60.*trend line, 50/i);
 assert.equal(p.asked.length,0);await p.voice(preview);assert.equal(p.asked.length,1);
 assert.deepEqual(tasks.chartDrawingGroup(p.asked[0]).recipes.map(x=>x.count),[20,30,40,60,50]);assert.equal(p.layers.length,0);
});
test('repair an out of range input and handle a duplicate without splitting the group',async t=>{
 const p=await setup(t);
 assert.match(await p.voice(box+' then draw a box around the last 4 candles'),/5 to 300/);
 await p.voice('twelve');assert.match(await p.voice(preview),/distinct/);
 assert.deepEqual(p.asked,[]);await p.voice('second one ten');await p.voice(preview);
 assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
for(const [command,part] of [
 ['mark supply over [noise] candles','supply'],['mark demand over [noise] candles','demand'],
 ['draw fibonacci extensions over [unclear] candles','Fibonacci extensions'],
 ['mark support and resistance over the last [unclear] candles','support and resistance'],
 ['draw a donchian channel over the last [noise] candles','Donchian channel'],
 ['draw a trend line through the last two swing highs over [noise] candles','swing high trend line']
])test('retain neighboring drawing while asking for '+part,async t=>{
 const p=await setup(t);const r=await p.voice(box+' then '+command);assert.ok(r.includes(part),r);
 assert.match(await p.voice('five'),/10 to 300/);assert.match(await p.voice('four hundred'),/10 to 300/);
 await p.voice('twenty');await p.voice(preview);assert.equal(p.asked.length,1);assert.equal(p.layers.length,0);
});
test('cancel a draft without preview',async t=>{
 const p=await setup(t);await p.voice(missing);assert.match(await p.voice('cancel'),/Discarded/);
 assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,0);
});
for(const action of ['approve drawing','delete drawing 1','watch supply','show gold','mark [unclear] zones','draw a box around the last [noise] candles then approve drawing'])
 test('never turn an unclear group with '+action+' into a drawing draft',async t=>{
 const p=await setup(t);const r=await p.voice(missing+' then '+action);
 assert.doesNotMatch(r,/How many candles|preview drawings/i);assert.deepEqual(p.asked,[]);
});
for(const event of ['panel','frame','market','expired'])test('reject a stale draft preview after '+event,async t=>{
 const p=await setup(t);await p.voice(missing);await p.voice('five');
 if(event==='expired')p.advance(30000);else p.state[event==='panel'?'activeChart':event]=event==='panel'?2:'other';
 assert.match(await p.voice(preview),/expired|changed/);
 assert.deepEqual(p.asked,[]);assert.equal(p.layers.length,0);
});
test('edit already recognized counts by drawing position and reject an ambiguous number',async t=>{
 const p=await setup(t);await p.voice(missing);assert.match(await p.voice('tree'),/How many candles/);
 await p.voice('five');assert.match(await p.voice('drawing 1 to eleven'),/box, 11/);
 await p.voice(preview);assert.match(p.asked[0],/last 11 candles/);
});

const editGroup='draft drawings '+box+' then '+mid;
const trend='draw a trend line through the last two swing highs over 20 candles';
for(const [title,start,edits,result] of [
 ['named spoken counts',editGroup,['make the box twenty one candles','set the midpoint to six candles'],[21,6]],
 ['copy',editGroup,['match the midpoint to the box'],[12,12]],
 ['skip by number',editGroup,['skip drawing one'],[5]],
 ['drop by type',editGroup+' then '+trend,['drop the trend line'],[12,5]],
 ['keep only',editGroup+' then '+trend,['keep only the box'],[12]],
 ['move first',editGroup,['move the midpoint to the front'],[5,12]],
 ['move last',editGroup,['move the first one last'],[5,12]],
 ['swap compound',editGroup+' then mark the highs and lows of the last 30 candles',['swap highs and lows with the box'],[30,5,12]],
 ['bulk both',editGroup,['use ten candles for both'],[10,10]],
 ['bulk missing',missing+' then '+trend.replace('20','[noise]'),['use fifteen candles for the rest'],[12,15,15]],
 ['default window','plan drawings '+box+' then mark demand',['change demand to 20 candles'],[12,20]],
 ['undo redo',editGroup,['make the box ten candles','drop the last','undo','undo','redo','redo'],[10]],
 ['numbered duplicate','draft drawings '+box+' then '+box.replace('12','10'),['drop the box','skip drawing one'],[10]],
 ['reject extra action',editGroup,['drop the box then approve drawing'],[12,5]]
])test('voice drawing edit '+title,async t=>{
 const p=await setup(t);const log=[await p.voice(start)];
 for(const edit of edits)log.push(await p.voice(edit));
 assert.deepEqual(p.asked,[]);log.push(await p.voice(preview));
 assert.equal(p.asked.length,1,log.join(' / '));
 const recipes=tasks.chartDrawingGroup(p.asked[0])?.recipes||[tasks.chartDrawingIntent(p.asked[0])];
 assert.deepEqual(recipes.map(x=>x.count),result,log.join(' / '));assert.equal(p.layers.length,0);
});
test('incompatible group stays intact',async t=>{
 const p=await setup(t);await p.voice(editGroup+' then '+trend);
 assert.match(await p.voice('use six candles for all'),/kept.*box, 12.*midpoint, 5.*trend line, 20/);
 assert.match(await p.voice('use ten candles for both'),/3 drawings/);
 assert.match(await p.voice('match the trend line to the midpoint'),/compatible/);
 assert.match(await p.voice('use thirty candles for all'),/box, 30.*midpoint, 30.*trend line, 30/);
});
test('single retained item needs approval',async t=>{
 const p=await setup(t);await p.voice(missing);await p.voice('drop the midpoint');
 assert.match(await p.voice('drop the box'),/last drawing/);
 await p.voice(preview);assert.equal(p.layers.length,0);assert.deepEqual(p.asked,[box]);
 assert.ok((await p.ask('approve drawing')).ok);assert.equal(p.layers.length,1);
});
test('fresh edit discards redo and respects original expiry',async t=>{
 const p=await setup(t);await p.voice(editGroup);p.advance(29000);
 await p.voice('drop the midpoint');await p.voice('undo');await p.voice('make the box eleven candles');
 assert.match(await p.voice('redo'),/Nothing to redo.*box, 11/);p.advance(1000);
 assert.match(await p.voice(preview),/expired/);assert.deepEqual(p.asked,[]);
});

for(const [title,start,edits,expected] of [
 ['single to pair','draft drawings '+box,['add a midpoint over five candles'],'box12 mid5'],
 ['insert before',editGroup,['insert supply over twenty candles before the box'],'supply20 box12 mid5'],
 ['insert after',editGroup,['add demand for thirty bars after drawing one'],'box12 demand30 mid5'],
 ['replace missing',missing,['replace the midpoint with a channel over fifteen candles'],'box12 channel15'],
 ['expand one',editGroup,['replace the box with a high trend line over twenty candles then a low trend line over thirty candles'],'highTrend20 lowTrend30 mid5'],
 ['append two',editGroup,['include support and resistance over twenty candles then fib extensions over sixty candles'],'box12 mid5 sr20 fibExtension60'],
 ['ask for missing count',editGroup,['add supply and demand','thirty'],'box12 mid5 zones30'],
 ['plain command',editGroup,['append '+trend],'box12 mid5 highTrend20'],
 ['undo added set',editGroup,['add demand over twenty candles then supply over twenty candles','undo'],'box12 mid5'],
 ['redo replacement',editGroup,['replace drawing two with highs and lows over eight candles','undo','redo'],'box12 range8'],
 ['add another box',editGroup,['add a box over ten candles'],'box12 mid5 box10'],
 ['native indicator',editGroup,['add a 7-candle range midpoint indicator'],'box12 mid5 mid7'],
 ['replace only',editGroup,['keep only the box','replace the box with fib over forty candles'],'fib40']
])test('extend voice draft '+title,async t=>{
 const p=await setup(t);const log=[await p.voice(start)];
 for(const edit of edits)log.push(await p.voice(edit));
 assert.deepEqual(p.asked,[]);log.push(await p.voice(preview));
 assert.equal(p.asked.length,1,log.join(' / '));
 const recipes=tasks.chartDrawingGroup(p.asked[0])?.recipes||[tasks.chartDrawingIntent(p.asked[0])];
 assert.equal(recipes.map(x=>x.kind+x.count).join(' '),expected,log.join(' / '));
 assert.equal(p.layers.length,0);
});
for(const [edit,reason] of [
 ['add a box over twelve candles',/repeat a drawing/],
 ['add supply then demand then highs and lows then fib',/five drawings/],
 ['replace the first with supply then approve drawing',/identify every/],
 ['add demand then delete drawing 1',/identify every/],
 ['insert supply before drawing four',/find that drawing/],
 ['add a box over the visible chart',/identify every/]
])test('keep original group after '+edit,async t=>{
 const p=await setup(t);await p.voice(editGroup);
 assert.match(await p.voice(edit),reason);await p.voice(preview);
 assert.deepEqual(p.asked,[box+' then '+mid]);assert.equal(p.layers.length,0);
});

for(const [start,edits,expected] of [
 ['draft a box',['eleven','add supply with the same window'],[11,11]],
 ['draft a box over twelve bars then a midpoint over six candles',['insert demand using the same window after the box'],[12,12,6]],
 ['plan a drawing, a midpoint over eight candles',['replace the midpoint with a box with the same candle count'],[8]],
 ['draft a box over ten candles then a midpoint over six candles',['add supply with the same window'],[10,6]],
 ['draft a box over ten candles then a midpoint over six candles',['replace the box with supply over twenty candles using the same window'],[10,6]]
])test('contextual draft '+start+' '+edits.join(' '),async t=>{
 const p=await setup(t);const log=[await p.voice(start)];
 for(const edit of edits)log.push(await p.voice(edit));
 assert.deepEqual(p.asked,[]);log.push(await p.voice(preview));
 assert.equal(p.asked.length,1,log.join(' / '));
 const recipes=tasks.chartDrawingGroup(p.asked[0])?.recipes||[tasks.chartDrawingIntent(p.asked[0])];
 assert.deepEqual(recipes.map(x=>x.count),expected,log.join(' / '));assert.equal(p.layers.length,0);
});

for(const [edits,expected,start=editGroup] of [
 [['double it','the box','make that five candles shorter'],[19,5]],
 [['double it','two','extend it by twenty one candles'],[12,31]],
 [['triple the midpoint','subtract five bars from it'],[12,10]],
 [['halve the box','make that one eleven candles longer'],[17,5]],
 [['add five candles to the midpoint','take two bars off it'],[12,8]],
 [['increase the first by ten candles','reduce it by three candles'],[19,5]],
 [['double both','shorten all drawings by two candles'],[22,8]],
 [['add supply over twenty candles','halve it'],[12,5,10]],
 [['move the box last','double that'],[5,24]],
 [['make the box ten candles','make the midpoint eleven candles','undo','double it'],[20,5]],
 [['double the box','triple the midpoint','undo','redo','make it twenty candles'],[24,20]],
 [['double the box','drop it'],[5]],
 [['double the midpoint','replace it with demand using the same window'],[12,10]],
 [['double the box','match the midpoint to it'],[24,24]],
 [['double the box','double both','halve it','drawing two'],[48,5]],
 [['double it'],[24],'draft a box over twelve candles'],
 [['double the box','drawing two'],[12,20],'draft a box over twelve candles then a box over ten candles']
])test('relative voice edit '+edits.join(' / '),async t=>{
 const p=await setup(t);const log=[await p.voice(start)];
 for(const edit of edits)log.push(await p.voice(edit));
 assert.deepEqual(p.asked,[]);log.push(await p.voice(preview));
 assert.equal(p.asked.length,1,log.join(' / '));
 const recipes=tasks.chartDrawingGroup(p.asked[0])?.recipes||[tasks.chartDrawingIntent(p.asked[0])];
 assert.deepEqual(recipes.map(x=>x.count),expected,log.join(' / '));assert.equal(p.layers.length,0);
});
for(const [edit,reason] of [
 ['halve both',/half a candle/],
 ['reduce both by one candle',/outside/],
 ['extend the midpoint by three hundred bars',/outside/],
 ['double it',/Which drawing/],
 ['double the box then approve drawing',/No changes/]
])test('relative draft stays unchanged after '+edit,async t=>{
 const p=await setup(t);await p.voice(editGroup);assert.match(await p.voice(edit),reason);
 await p.voice(preview);assert.deepEqual(p.asked,[box+' then '+mid]);assert.equal(p.layers.length,0);
});
test('relative edit cannot guess a missing base',async t=>{
 const p=await setup(t);await p.voice(missing);
 assert.match(await p.voice('double the midpoint'),/starting candle count/);
 assert.match(await p.voice('ten'),/midpoint, 10/);
});
test('relative edit cannot silently duplicate the same box',async t=>{
 const p=await setup(t);await p.voice('draft a box over ten candles then a box over twenty candles');
 assert.match(await p.voice('double the first'),/repeat a drawing.*box, 10.*box, 20/);
});
test('clarification expires on market change',async t=>{
 const p=await setup(t);await p.voice(editGroup);await p.voice('double that');p.state.market='other';
 assert.match(await p.voice('drawing one'),/changed/);assert.deepEqual(p.asked,[]);
});
test('clarify among matching boxes only',async t=>{
 const p=await setup(t);await p.voice(editGroup+' then '+box.replace('12','10'));
 assert.match(await p.voice('double the box'),/Choose 1 or 3/);
 assert.match(await p.voice('the midpoint'),/matching drawings/);
 assert.match(await p.voice('drawing five'),/matching drawings/);
 assert.match(await p.voice('third'),/box, 12.*midpoint, 5.*box, 20/);
 assert.deepEqual(p.asked,[]);
});

const sequence='double the box then move it last then make it five candles shorter';
const broken='double the box then halve the midpoint then swap the box with the midpoint';
for(const [edits,expected] of [
 [[sequence],[5,19]],
 [['double the box and match the midpoint to it'],[24,24]],
 [['move the box last, and then double the first'],[10,12]],
 [['add demand over fifteen candles then double it then move it first'],[30,12,5]],
 [['add supply and demand over twenty candles and double it'],[12,5,40]],
 [['replace the box with supply over twenty candles then demand over thirty candles then drop the midpoint'],[20,30]],
 [['drop the box then double it'],[10]],
 [['use ten candles for both then halve the midpoint then double the box then move it last then triple the first'],[15,20]],
 [[sequence,'undo'],[12,5]],
 [[sequence,'undo','redo','double it'],[5,38]],
 [[broken,'replace step two with double the midpoint'],[10,24]],
 [[broken,'skip that step'],[5,24]],
 [[broken,'replace step one with triple the box','fix step 2 to triple the midpoint'],[15,24]],
 [[broken,'replace step two with halve the midpoint','change step two to double the midpoint','undo'],[12,5]],
 [[broken,'double the midpoint','skip that step'],[12,10]],
 [['double the box','undo',broken,'redo'],[24,5]],
 [['double the box',broken,'halve it'],[12,5]]
])test('rehearse draft sequence '+edits.join(' / '),async t=>{
 const p=await setup(t);const log=[await p.voice(editGroup)];
 for(const edit of edits)log.push(await p.voice(edit));
 assert.deepEqual(p.asked,[]);log.push(await p.voice(preview));
 assert.equal(p.asked.length,1,log.join(' / '));
 const recipes=tasks.chartDrawingGroup(p.asked[0])?.recipes||[tasks.chartDrawingIntent(p.asked[0])];
 assert.deepEqual(recipes.map(x=>x.count),expected,log.join(' / '));assert.equal(p.layers.length,0);
});
for(const [edit,reason] of [
 [broken,/Step 2 failed.*half a candle.*Nothing changed/],
 ['double the box then move it first then triple it then halve it then drop it then double it',/five short edits/],
 ['double the box then drop the midpoint then drop the box',/Step 3 failed.*last drawing/],
 ['double both then double it',/Step 2 failed.*Which drawing/],
 ['double the box then approve drawing',/No changes/],
 ['double the box then preview drawings',/No changes/],
 ['double the midpoint then cancel drawings',/No changes/],
 ['double the box then make the box four candles',/Step 2 failed.*outside/]
])test('roll back voice edits '+edit,async t=>{
 const p=await setup(t);await p.voice(editGroup);assert.match(await p.voice(edit),reason);
 assert.deepEqual(p.asked,[]);await p.voice(preview);assert.deepEqual(p.asked,[box+' then '+mid]);assert.equal(p.layers.length,0);
});
test('reject duplicate at the end of a sequence',async t=>{
 const p=await setup(t);await p.voice('draft a box over ten candles then a box over twenty candles');
 assert.match(await p.voice('make the first twenty candles then move it last'),/repeat a drawing.*box, 10.*box, 20/);
});
test('retry cannot extend the draft lifetime',async t=>{
 const p=await setup(t);await p.voice(editGroup);p.advance(29000);await p.voice(broken);p.advance(1000);
 assert.match(await p.voice('skip that step'),/expired/);assert.deepEqual(p.asked,[]);
});
for(const edit of ['replace step two with double the box','redo','double it'])test('expired draft consumes '+edit,async t=>{
 const p=await setup(t);await p.voice(editGroup);await p.voice(broken);p.advance(30000);
 assert.match(await p.voice(edit),/expired/);assert.deepEqual(p.asked,[]);
});
