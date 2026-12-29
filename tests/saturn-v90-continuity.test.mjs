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
test('an unresolved latest break becomes the subject even after a previous recovery',async()=>{
 const p=await review();
 for(const x of [4,5,3,2])close(p,x);
 await p.ask('show first recovery');
 assert.match((await p.ask('did the last break recover')).text,/break 2.*No return/);
 assert.match((await p.ask('how far did it go')).text,/break 2.*close 2/);
 close(p,5);
 assert.match((await p.ask('has it recovered')).text,/return 2/);
 assert.match((await p.ask('did that recovery hold')).text,/No completed candle since the return/);
 close(p,6);
 assert.match((await p.ask('did it hold')).text,/1 later close.*no new closing break/i);
});
test('distinguish a failed return from the current state without changing the chosen break',async()=>{
 const p=await review();
 for(const x of [4,5,6,3,5,7])close(p,x);
 for(const [q,re] of [
 ['show first break',/break 1/],
 ['did the recovery last',/broke again 2 candles after.*close 3.*back across/i],
 ['what changed since then',/5 later candles.*close 4 to 7.*1 new break.*2 returns/i],
 ['how long did it hold',/1 completed candle before/i],
 ['show that candle',/break 1.*close 4/],
 ['show the next break',/break 2/],
 ['did it hold',/1 later close.*no new closing break/i],
 ['what happened since then',/2 later candles.*close 3 to 7.*0 new breaks.*1 return/i]
 ])assert.match((await p.ask(q)).text,re,q);
 assert.deepEqual(p.layers,[]);
});
test('wick, open break, and supply return have separate meanings',async()=>{
 const p=await review({high:13,open:11,close:10});
 for(const x of [15,16])close(p,x);
 await p.ask('show first wick probe');
 assert.match((await p.ask('did that recovery hold')).text,/wick.*not a recovery/i);
 assert.match((await p.ask('what changed since then')).text,/1 later candle.*close 15 to 16.*beyond/i);
 await p.ask('show next break');
 assert.match((await p.ask('did it hold')).text,/no completed return/i);
 assert.match((await p.ask('what changed since then')).text,/No later completed candles/);
 close(p,15);close(p,16);
 assert.match((await p.ask('how long did it hold')).text,/0 completed candles before.*beyond/i);
 assert.equal(tasks.setupReviewTurn('did it hold and delete everything',p.env),null);
});
test('a later correction invalidates a follow-up that relied on the new prices',async()=>{
 const p=await review();close(p,4);
 await p.ask('show first break');
 close(p,5);close(p,6);
 assert.match((await p.ask('did it hold')).text,/no new closing break/i);
 p.bars.at(-2).high++;
 assert.match((await p.ask('what changed since then')).text,/Earlier prices changed/);
 assert.equal(tasks.setupReviewTurn('did it hold',p.env),null);
});
test('a summary distinguishes failed recoveries from untested returns',async()=>{
 const p=await review();
 for(const x of [4,5,4,5,7,3,5])close(p,x);
 assert.match((await p.ask('how many recoveries failed')).text,/3 returns.*2 broke again.*1 awaiting/i);
 close(p,7);
 assert.match((await p.ask('how many recoveries held')).text,/2 broke again.*1 held.*0 awaiting/i);
 assert.match((await p.ask('which recovery lasted longest')).text,/return 2.*1 completed candle.*before/i);
 assert.match((await p.ask('show that candle')).text,/return 2/);
 assert.match((await p.ask('show the latest failed recovery')).text,/return 2/);
 assert.match((await p.ask('show the first failed recovery')).text,/return 1/);
 assert.match((await p.ask('how long did it hold')).text,/0 completed candles/);
 assert.deepEqual(p.layers,[]);
});
test('a recovery with no later break cannot win a ranking of finished intervals',async()=>{
 const p=await review();close(p,4);close(p,6);close(p,7);
 assert.match((await p.ask('which recovery lasted longest')).text,/No recovery has broken again/);
 assert.match((await p.ask('how many recoveries held')).text,/1 held.*0 awaiting/);
 assert.equal(tasks.setupReviewTurn('show first failed recovery and approve drawing',p.env),null);
});
