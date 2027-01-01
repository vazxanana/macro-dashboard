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
const left='snap the left edge to highest high';
function tied(){
 const p=fixture();
 p.bars.at(-14).high=20;
 p.bars.at(-5).low=2;
 return p;
}
test('resolve a short answer within one draft and leave a question hypothetical',async()=>{
 const {say,layers,env}=tied();
 await say(box,/20 completed/);
 await say(left,/2 candles tie.*left edge/);
 await say('approve drawing',/Choose a tied candle/);
 await say('which candles tied?',/1\..*UTC.*2\..*UTC/s);
 await say('the latest one?',/What if.*13 completed.*unchanged/);
 const request=tasks.chartRequest('the latest one',env);
 assert.equal(request.owns(),true);
 assert.match((await tasks.run(request.review(),env)).text,/13 completed bars/);
 await say('undo box edit',/20 completed/);
 assert.deepEqual(layers,[]);
});
test('choose two edges as one change, revisit first choice and reject a superseded reply',async()=>{
 const {say,env}=tied();
 await say(box,/20 completed/);
 await say(left+' and right edge to lowest low',/tie.*left edge/);
 await say('what about the first one?',/Still choosing the left edge/);
 await say('the first one',/tie.*right edge/);
 const old=tasks.setupReviewTurn('latest',env);
 await say('undo my first tie choice',/tie.*left edge/);
 assert.equal((await tasks.run(old,env)).ok,false);
 await say('last',/tie.*right edge/);
 await say('choose the earliest candle',/6 completed bars/);
 await say('undo box edit',/20 completed/);
});
test('read tied choices in pages with stable numbering and cancel only the edit',async()=>{
 const {say,bars,layers}=fixture();
 for(const b of bars.slice(-21,-1))b.high=20;
 await say(box,/20 completed/);
 await say(left,/20 candles tie.*next tied candles/s);
 await say('next tied candles',/7\..*12\./s);
 await say('last tied candles',/19\..*20\./s);
 await say('use tied candle 21',/1 to 20/);
 await say('preview tied candle 10',/11 completed bars/);
 await say('keep the original window',/Snap cancelled/);
 await say('approve drawing',/box/i);
 assert.equal(layers.length,1);
});
test('a delayed choice never transfers across bars or extends the original clock',async()=>{
 for(const drift of [p=>p.setNow(31000),p=>p.bars.at(-8).close++]){
  const p=tied();await p.say(box,/20 completed/);await p.say(left,/tie/);
  const step=tasks.setupReviewTurn('latest',p.env);drift(p);
  assert.equal((await tasks.run(step,p.env)).ok,false);
  assert.equal(p.layers.length,0);
 }
});
