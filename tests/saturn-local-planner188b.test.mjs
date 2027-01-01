import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function paused(){
 let t=1800000000000;
 const chart={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:t/1000-(120-i)*3600,open:100,low:99,high:105,close:100+i/30}));
 const calls=[];
 const env={now:()=>t,chartState:()=>chart,deskCan:k=>k!=='rows',
  drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>bars}),
  desk:async a=>{calls.push(a);return a.do==='shapes'?{added:a.add.map(x=>JSON.stringify(x)),kept:0}:'added';}};
 const ask=q=>P.turn(q,env).run();
 const items=[10,20,40].map(n=>({kind:'ma',type:'ema',n}));
 items.push({kind:'range',n:15,skipBars:2});
 assert.ok((await P.propose(env,{items})).ok);
 assert.ok((await ask('approve step by step')).ok);
 assert.ok((await ask('change action 2 to SMA 30')).ok);
 return {env,calls,ask,chart,bars,advance:ms=>t+=ms};
}
const approve='approve pending correction',show='show pending correction';
test('contextual edits preserve family or length, and separate original from last preview',async()=>{
 const {ask,calls}=await paused();
 assert.match((await ask('show me before and after')).text,/EMA 20 → SMA 30.*Before • EMA 20 at.*After • SMA 30 at.*10 longer/s);
 assert.match((await ask('make that 35 instead')).text,/EMA 20 → SMA 35/);
 assert.match((await ask('make it 3 periods shorter')).text,/EMA 20 → SMA 32/);
 assert.match((await ask('keep the period but switch to WMA')).text,/EMA 20 → WMA 32/);
 assert.match((await ask('compare the last two corrections')).text,/SMA 32 → WMA 32.*same length/s);
 assert.equal(calls.length,1);
});
test('trial alternatives require a selection and a fresh approval with a separate execution command',async()=>{
 const {ask,calls}=await paused();
 assert.match((await ask('what about 31?')).text,/SMA 30 → SMA 31.*Alternative only/s);
 assert.equal((await ask(approve)).ok,false);
 assert.match((await ask('use the alternative setting')).text,/EMA 20 → SMA 31/);
 assert.ok((await ask(approve)).ok);
 assert.equal(calls.length,1);
 await ask('next step');
 assert.deepEqual(calls.map(c=>c.list[0]),[{t:'ema',n:10},{t:'sma',n:31}]);
});
test('reviewing the selected value dismisses the trial and keeps the previous proposal',async()=>{
 const {ask,calls}=await paused();
 await ask('what if we used EMA 55?');
 assert.match((await ask(show)).text,/EMA 20 → SMA 30/);
 assert.equal((await ask('use that alternative correction')).ok,false);
 assert.ok((await ask(approve)).ok);
 await ask('next step');
 assert.deepEqual(calls[1].list[0],{t:'sma',n:30});
});
test('preview history undoes and redoes edits without rolling back the chart',async()=>{
 const {ask,calls}=await paused();
 await ask('use 35 instead');
 await ask('2 longer');
 assert.match((await ask('undo correction edit')).text,/SMA 35/);
 assert.match((await ask('show correction history')).text,/SMA 30.*Current • SMA 35.*Redo • SMA 37/s);
 assert.match((await ask('redo correction')).text,/SMA 37/);
 assert.match((await ask('restore the first correction')).text,/EMA 20 → SMA 30/);
 await ask('undo correction');
 await ask('use 38 instead');
 assert.equal((await ask('redo correction')).ok,false);
 assert.equal(calls.length,1);
});
test('invalid edits cannot fall through to a superseded alternative or the approved queue',async()=>{
 const {ask,calls}=await paused();await ask('what about 39?');
 assert.equal((await ask('make it 300 instead')).ok,false);
 assert.equal((await ask('use the alternative setting')).ok,false);
 assert.equal((await ask(approve)).ok,false);
 assert.equal((await ask('continue all')).ok,false);
 assert.match((await ask(show)).text,/EMA 20 → SMA 30/);
 assert.equal(calls.length,1);
});
test('undo or cancel without a scope cannot remove completed work while editing',async()=>{
 const {ask,calls}=await paused();
 assert.match((await ask('undo')).text,/undo correction edit/);
 assert.match((await ask('cancel')).text,/discard pending correction/);
 assert.ok((await ask('cancel this correction')).ok);
 await ask('next step');
 assert.deepEqual(calls[1].list[0],{t:'ema',n:20});
});
test('the first preview deadline applies to all revisions and a moved panel blocks historical choices',async()=>{
 const p=await paused();p.advance(119000);
 await p.ask('set the period to 25');
 assert.match((await p.ask('when does this correction expire?')).text,/1 second left/);
 p.advance(1000);
 assert.equal((await p.ask('undo correction')).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.calls.length,1);
 const b=await paused();await b.ask('use 35 instead');b.chart.activeChart=2;
 assert.equal((await b.ask('undo correction')).ok,false);
 assert.equal(b.calls.length,1);
});
test('changing the target action drops unrelated history and keeps the box offset',async()=>{
 const {ask,calls}=await paused();await ask('use 35 instead');
 await ask('change action 4 to 25 candles');
 assert.equal((await ask('undo correction edit')).ok,false);
 assert.match((await ask('5 bars shorter')).text,/Box of 20 candles.*2 closed bars back/s);
 assert.match((await ask('show before and after')).text,/Box of 15 candles.*Box of 20 candles/s);
 assert.equal(calls.length,1);
});
