import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
const box='draw a box from 20 bars ago to 1 bar ago';
function fixture(){
 const p=historyPage();
 const bars=p.bars.slice(-21);
 for(const b of bars)Object.assign(b,{open:10,close:10,high:11,low:9});
 Object.assign(bars[2],{open:10,close:14,high:20,low:9});
 Object.assign(bars[12],{open:11,close:7,high:11,low:2});
 Object.assign(bars[19],{open:10,close:10,high:10.5,low:9.5});
 Object.assign(bars[20],{open:10,close:12,high:200,low:1});
 const say=async(q,re)=>{const r=await p.ask(q);assert.match(r.text,re,q);return r;};
 return {...p,say};
}
test('choose both ends from the original closed window, undo together, retain deadline',async()=>{
 const {say,layers,setNow}=fixture();
 await say(box,/20 completed bars/);
 const both='snap the left edge to the highest high and the right edge to the lowest low';
 await say(both+'?',/What if.*highest high 20.*lowest low 2.*11 completed bars.*unchanged/);
 await say('review endpoints',/20 completed bars/);
 setNow(25000);await say(both,/11 completed bars.*6 seconds/);
 await say('undo box edit',/20 completed bars/);
 await say('redo box edit',/11 completed bars/);
 assert.deepEqual(layers,[]);
 setNow(31000);assert.equal((await say('approve drawing',/expired|changed|fresh|preview/i)).ok,false);
});
test('measure body and wick rankings, retain line fields for close-based choices',async()=>{
 const {say}=fixture();
 await say('connect lows from 20 bars ago to 1 bar ago',/Trend line/);
 await say('preview move first anchor to highest close',/highest close 14.*anchored to its low/);
 await say('snap first anchor to longest upper wick and second anchor to longest lower wick',/upper wick 6.*lower wick 5.*high 20.*low 2/);
 await say('undo line edit',/20 completed bars/);
 await say('snap start to largest bullish body and end to largest bearish body',/bullish body 4.*bearish body 4.*11 completed bars/);
});
test('do not silently break ties, reverse endpoints or apply a stale queued change',async()=>{
 const {say,env,bars}=fixture();
 bars.at(-4).high=20;
 await say(box,/20 completed bars/);
 await say('snap left edge to highest high',/tie.*earliest or latest/);
 await say('snap left edge to latest highest high and right edge to lowest low',/reverse.*unchanged/);
 await say('snap left edge to earliest highest high',/earliest of 2.*18 completed bars/);
 const queued=tasks.setupReviewTurn('snap end to lowest close',env);
 bars.at(-3).high++;
 assert.equal((await tasks.run(queued,env)).ok,false);
});
test('range metrics only use closed candles and preserve a failed candidate',async()=>{
 const {say}=fixture();
 await say(box,/20 completed bars/);
 await say('snap start to widest candle and end to narrowest candle',/widest candle 11.*narrowest candle 1/);
 await say('snap start to highest high and left edge to lowest low',/one target per endpoint/);
 await say('review endpoints',/18 completed bars/);
});
