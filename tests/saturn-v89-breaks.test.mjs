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

const hold='did that setup hold?',change='what changed since the setup review?';
function close(p,close,low=close-1,high=close+1){
 const last=p.bars.at(-1);
 Object.assign(last,{open:close,high,low,close});
 p.bars.push({time:last.time+3600,open:10,high:99,low:3,close:99});
}
test('short recovery questions follow the chosen break, even after another candle closes',async()=>{
 const p=await review();
 for(const x of [4,5,3,2])close(p,x);
 await p.ask('show second break');
 assert.match((await p.ask('did it recover?')).text,/break 2.*No return in the next 1/);
 assert.match((await p.ask('show that candle')).text,/break 2.*close 3/);
 close(p,5);
 assert.match((await p.ask('is it back yet')).text,/return 2.*close 5/);
 assert.match((await p.ask('how long was it outside')).text,/break 2.*2 candles later/);
 assert.match((await p.ask('show that candle')).text,/return 2/);
});
test('unqualified recovery checks latest break, ever asks about any recovery',async()=>{
 const p=await review();
 for(const x of [4,6,3])close(p,x);
 assert.match((await p.ask('did it recover')).text,/break 2.*No return/);
 assert.match((await p.ask('did it ever recover')).text,/return 1.*close 6/);
 assert.match((await p.ask('did the last break recover')).text,/break 2.*No return/);
});
test('rank completed runs by closing distance and time without counting open runs as recovered',async()=>{
 const p=await review();
 for(const x of [4,3,5,2,6,1])close(p,x,x-0.5);
 for(const [q,re] of [
 ['compare the breaks',/3 breaks.*2 recovered.*1 still open/],
 ['which break was deepest',/break 3.*close 1.*4 below/],
 ['which recovered fastest',/break 2.*1 candle later/],
 ['which took longest to recover',/break 1.*2 candles later/],
 ['show that candle',/break 1.*close 4/],
 ['how far did it go',/close 3.*2 below/],
 ['show next break',/break 2/],
 ['how far did it go',/close 2.*3 below/]
 ])assert.match((await p.ask(q)).text,re,q);
 assert.deepEqual(p.layers,[]);
});
test('supply ties, no close through, open break, and excluded forming candle',async()=>{
 const p=await review({high:13,open:11,close:10});
 close(p,15);
 assert.match((await p.ask('did it recover')).text,/No closing break/);
 close(p,17);
 assert.match((await p.ask('which recovered fastest')).text,/No completed recovery/);
 for(const x of [15,17,15])close(p,x);
 assert.match((await p.ask('which break was deepest')).text,/break 1.*close 17.*2 above.*tie/i);
 assert.match((await p.ask('which recovered fastest')).text,/break 1.*1 candle later.*tie/i);
 assert.equal(tasks.setupReviewTurn('compare breaks and approve drawing',p.env),null);
});
test('natural follow-ups compare equal windows around the chosen event without moving it',async()=>{
 const p=await review();
 for(const x of [7,6,4,3,5,4])close(p,x);
 for(const [q,re] of [
 ['show the first break',/break 1/],
 ['what happened just before that?',/Before.*close 6.*high 7.*low 5/i],
 ['two candles before that',/Before.*close 7 to 6.*high 8.*low 5/i],
 ['compare two candles before and after',/Before.*close 7 to 6.*After.*close 3 to 5/i],
 ['show the next one',/break 2/],
 ['what about the previous one?',/break 1/],
 ['what about the second one',/break 2/],
 ['compare 1 bar before and after',/1 before and 0 after/],
 ['show that candle',/break 2/],
 ['go back one break',/break 1/],
 ['what happened four candles later',/Only 3 later/]
 ])assert.match((await p.ask(q)).text,re,q);
 assert.deepEqual(p.layers,[]);
});
test('window boundaries respect the original review and selected event type',async()=>{
 const p=await review();
 for(const x of [4,5,4,5])close(p,x);
 for(const q of ['what about the next one','two candles before that','compare two bars before and after'])
   assert.equal(tasks.setupReviewTurn(q,p.env),null);
 await p.ask('show first break');
 assert.match((await p.ask('what happened before that')).text,/Only 0 earlier/);
 await p.ask('show next return');
 assert.match((await p.ask('show next one')).text,/return 2/);
 assert.match((await p.ask('show previous one')).text,/return 1/);
 assert.match((await p.ask('compare 101 bars before and after')).text,/1 to 100/);
 assert.equal(tasks.setupReviewTurn('show next one and delete drawing',p.env),null);
 const old=tasks.planContext('compare one candle before and after',p.env);
 await p.ask('show next break');
 assert.equal((await tasks.run(old,p.env)).ok,false);
});
test('changing topic releases a pronoun without discarding the underlying review',async()=>{
 const p=await review();
 for(const x of [4,5,4])close(p,x);
 await p.ask('show first break');
 const pending=tasks.planContext('show the next one',p.env);
 assert.ok(pending);
 tasks.releaseSetupEvent(p.env);
 assert.equal(tasks.setupReviewTurn('show the next one',p.env),null);
 assert.equal((await tasks.run(pending,p.env)).ok,false);
 assert.match((await p.ask('show second break')).text,/break 2/);
 await p.ask('draw a box around the last 10 candles');
 assert.equal(tasks.setupReviewTurn('show the previous one',p.env),null);
});
