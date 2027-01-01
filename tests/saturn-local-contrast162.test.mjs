import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

function grid(){
 const p=historyPage(),two=historyPage(),three=historyPage();
 const pages=[p,two,three];
 p.state.layout=3;
 p.state.market='xag';
 p.env.drawingChart=state=>pages[state.activeChart-1].cx;
 for(const page of pages){
   page.reads=0;
   page.cx.bars=()=>{page.reads++;return page.bars;};
 }
 async function say(q,pattern){
   const req=tasks.chartRequest(q,p.env);
   assert.equal(req.owns(),true,q);
   const result=await tasks.run(req.review(),p.env);
   assert.match(result.text,pattern,q);
   assert.equal(p.state.activeChart,1);
   assert.ok(pages.every(a=>!a.layers.length));
   return result;
 }
 return {p,two,three,say};
}
async function compared(change){
 const g=grid();
 change?.(g);
 await g.say('show a trade opportunity on gold without switching',/More than one match/);
 await g.say('compare matching panels',/Panel 2.*Panel 3/s);
 return g;
}
function append(page){
 page.bars.push({...page.bars.at(-1),time:page.bars.at(-1).time+3600});
}
test('attribute a difference to the price fields and checks for one side only',async()=>{
 const {say,p}=await compared(({three})=>three.bars.at(-2).low=9);
 const r=await say('why do the panels disagree on demand?',/verdicts differ.*different recorded prices .*low P2 7, P3 9.*touch .*Panel 2 passed.*Panel 3 failed/s);
 assert.doesNotMatch(r.text,/supply •/);
 await say('compare panel two with panel three for supply',/Shared checks .*touch failed/s);
 await say('compare panels one and two',/Both panels must be/);
 await say('compare panels two and two',/two different panels/);
 assert.equal(p.reads,0);
});
test('align two feeds to the latest shared boundary without rewriting their saved results',async()=>{
 const {say,three}=await compared(({three})=>append(three));
 await say('do the panels agree?',/readings end at different times/);
 await say('compare panels at the last common close',/Shared boundary.*verdicts agree.*Same final candle interval/s);
 await say('what failed on panel three?',/Failed touch/);
 append(three);
 await say('compare panels two and three at the same time',/Shared boundary.*Later closes available/s);
});
test('distinguish changes to a previous candle from a later completed one and filter by direction',async()=>{
 const {say,two,three}=await compared();
 await say('which panel checks changed?',/Refresh the remote scan first/);
 two.bars.at(-2).low=9;
 append(three);
 await say('refresh the remote scan',/Previous reading/);
 await say('what changed since the last remote scan?',/Panel 2 .*Earlier candles were revised.*touch stopped passing.*Panel 3 .*1 new completed candle/s);
 const r=await say('what started passing in the remote scan on panel two?',/Panel 2 .*No matching changes/s);
 assert.doesNotMatch(r.text,/Panel 3|stopped passing/);
 await say('what stopped passing on the remote scan on panel two?',/touch stopped passing/);
 three.bars.at(-2).high++;
 await say('which checks differ?',/saved candles changed/);
});
test('refuse alignment when the feeds never share a close, and expire with the scan',async()=>{
 const {p,say}=await compared(({three})=>three.bars.forEach(b=>b.time+=60));
 await say('align the panels',/No shared boundary/);
 p.setNow(121000);
 await say('why did those panels disagree?',/expired/);
});
test('show historical price mismatches even if the final retest agrees',async()=>{
 const {say}=await compared(({three})=>three.bars.at(-10).high+=0.1);
 await say('compare panel prices',/verdicts agree.*50 shared timestamps out of 50.*1 with different prices.*First difference/s);
});
