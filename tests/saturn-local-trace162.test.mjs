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
async function differences(){
 const g=await compared(({three})=>{
   three.bars.at(-10).high+=0.5;
   three.bars.at(-5).high+=0.5;
   three.bars.at(-2).low=9;
 });
 await g.say('compare panel prices',/3 with different prices/);
 return g;
}
test('walk a filtered sequence, report ties and preserve the selected candle on a dead end',async()=>{
 const {say}=await differences();
 await say('list candle mismatches',/3 mismatched candles.*1\..*high.*3\..*low/s);
 await say('largest high difference',/Difference 1 of 3.*2 tied.*spread 0.5/s);
 await say('next price difference',/Difference 2 of 3/);
 await say('next price difference',/Selection unchanged/);
 await say('current price difference',/Difference 2 of 3/);
 await say('first low difference',/Difference 3 of 3.*Panel 2 7 .*Panel 3 9/s);
});
test('one-candle substitution isolates the retest check and never changes either source',async()=>{
 const {say,two,three}=await differences();
 const before=JSON.stringify([two.bars,three.bars]);
 await say('largest price difference',/Difference 3 of 3/);
 await say('does that difference matter?',/Hypothetical only.*Panel 2 using Panel 3 .*demand retest → no confirmed retest.*touch would fail.*Panel 3 using Panel 2 .*touch would pass/s);
 const one=await say('what if we used the candle from panel two?',/Panel 3 using Panel 2/);
 assert.doesNotMatch(one.text,/Panel 2 using Panel 3/);
 await say('what if we used panel one’s candle?',/Choose a source panel/);
 assert.equal(JSON.stringify([two.bars,three.bars]),before);
 await say('what failed on panel three?',/Failed touch/);
});
test('retain only the last comparison and reject delayed navigation and revised history',async()=>{
 const {p,three,say}=await differences();
 const delayed=tasks.setupReviewTurn('first price difference',p.env);
 await say('last price difference',/Difference 3/);
 assert.equal((await tasks.run(delayed,p.env)).ok,false);
 three.bars.at(-5).high++;
 await say('current price difference',/saved candles changed/);
 await say('refresh the remote scan',/Candles changed/);
 assert.equal(tasks.setupReviewTurn('next price difference',p.env),null);
});
test('validate older aligned evidence even if the latest fifty candles remain unchanged',async()=>{
 const {three,say}=await compared(({three})=>{
   three.bars.at(-2).low=9;
   three.bars.push({...three.bars.at(-1),time:three.bars.at(-1).time+3600});
 });
 await say('align the panels',/Shared boundary.*1 with different prices/s);
 await say('first price difference',/Difference 1/);
 three.bars[150].high++;
 await say('does that difference matter?',/aligned candles changed/);
});
test('isolate single substitutions that affect verdicts separately from other mismatches',async()=>{
 const {say}=await differences();
 await say('which price differences matter?',/1 of 3 mismatched candles.*Panel 2 → no confirmed retest.*Panel 3 → demand retest.*Hypothetical only/s);
 await say('first decisive candle',/Difference 3 of 3.*touch would fail/s);
 await say('next decisive candle',/Selection unchanged/);
});
