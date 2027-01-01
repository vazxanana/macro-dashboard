import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function review(){
 const p=historyPage();
 p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
 p.append=(values={},spacing=3600)=>{
   const b=p.bars.at(-1);
   Object.assign(b,{open:9,low:9,high:11,close:10},values);
   p.bars.push({time:b.time+spacing,open:10,low:9,high:11,close:10});
 };
 await p.ask('show a trade opportunity');
 p.append();
 await p.say('show near miss recoveries for demand within two candles since the scan',/1 incomplete/);
 await p.say('first incomplete near miss',/candle 1/);
 return p;
}
async function approved(){
 const p=await review();
 p.append();p.append({low:7});
 await p.ask('refresh the recovery review');
 await p.say('mark recoveries with a failed touch check',/Preview.*1 → 3.*2 → 3/s);
 await p.ask('approve drawing');
 assert.equal(p.layers.length,1);
 return p;
}
async function selected(){
 const p=await approved();
 await p.say('what if we waited one fewer candle?',/1 changed/);
 await p.say('first lost recovery',/demand miss 1/);
 return p;
}
test('inspect alternate versus original geometry without a write then approve an independent overlay',async()=>{
 const p=await selected();
 await p.say('box that path?',/Would use candles 1, 2 .*1-candle window.*No preview changed/s);
 await p.say('draw a fib across the original window path?',/Would use candles 1, 2, 3 .*2-candle window/s);
 await p.say('box the scenario path',/Preview.*Scenario from drawing 1.*candles 1, 2 .*unresolved at candle 2/s);
 await p.say('why candle 2',/Close 1 of 1 .*End of this path.*unresolved/s);
 assert.equal(p.layers.length,1);
 await p.ask('approve drawing');
 assert.equal(p.layers.length,2);
 await p.say('why those candles?',/Approved candles 1, 2 .*scenario path/s);
 await p.say('first marked candle',/Original demand miss/);
 await p.say('what changed since then?',/fixed historical path/);
});
test('choose just the extra candle and preserve the pending drawing while asking a question',async()=>{
 const p=await selected();
 await p.say('box the extra candles',/Only one extra candle/);
 await p.say('label the extra candles',/Preview.*candles 3 .*extra candles/s);
 await p.say('mark the scenario endpoints?',/Would use candles 1, 2 /);
 await p.say('next changed miss',/Approve or cancel/);
 await p.say('review the preview',/candles 3 .*extra candles/s);
 assert.equal(p.layers.length,1);
});
test('the longer path supports trend and channel edits while protecting the selection',async()=>{
 const p=await selected();
 await p.say('connect the lows of the longer window path',/Preview.*candles 1, 2, 3 .*longer window path/s);
 await p.say('use a channel',/Preview.*longer window path/s);
 await p.say('keep only the endpoints',/candles 1, 3 .*longer window path/s);
 await p.say('undo preview edit',/candles 1, 2, 3 .*longer window path/s);
 await p.say('why candle 3',/End of this path .*recovered/);
});
test('require a selection, reject new candles and keep the approved drawing',async()=>{
 const p=await approved();
 await p.say('box the scenario path',/Select a miss/);
 await p.ask('show recovery times');
 await p.ask('show the fastest recovery');
 p.append();
 await p.say('draw that path',/New candles closed/);
 assert.equal(p.layers.length,1);
});
test('do not bridge an interrupted or incomplete comparison',async()=>{
 const p=await review();
 await p.ask('mark incomplete near misses');
 await p.ask('approve drawing');
 await p.ask('what if we waited another candle?');
 await p.ask('first uncertain miss');
 await p.say('box that path',/incomplete/);
 p.append({},7200);p.append({low:7});
 await p.ask('refresh the window comparison');
 await p.ask('first uncertain miss');
 await p.say('box that path',/missing interval/);
 assert.equal(p.layers.length,1);
});
