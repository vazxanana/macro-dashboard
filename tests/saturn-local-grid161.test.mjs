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
test('locate matching charts from metadata then inspect only the explicitly picked panel',async()=>{
 const {p,two,three,say}=grid();
 await say('show a trade opportunity on gold one hour and explain why',/Select the requested chart/);
 await say('which panels match?',/Panel 2.*Panel 3/s);
 await say('scan it without switching',/More than one match/);
 assert.equal(p.reads+two.reads+three.reads,0);
 await say('scan panel two without switching',/Panel 2 .*Demand 5 to 8.*Passed touch/s);
 assert.deepEqual([p.reads,two.reads,three.reads],[0,1,0]);
 await say('what failed on panel two?',/Failed touch/);
 await say('what passed on panel three?',/outside the requested selection/);
});
test('compare matching panels without reading the current instrument or including an unfinished candle',async()=>{
 const {p,two,three,say}=grid();
 three.bars.at(-1).close=999;
 await say('show a trade opportunity on gold without switching',/More than one match/);
 await say('compare matching panels',/Panel 2 .*Possible demand retest.*Panel 3 .*Possible demand retest/s);
 await say('compare demand checks across matching panels',/Panel 2 .*4 of 4.*Panel 3 .*4 of 4/s);
 assert.equal(p.reads,0);
 three.bars.at(-2).high++;
 await say('what passed on panel three?',/saved candles changed/);
 await say('refresh the remote scan',/Same recorded closes.*Candles changed/s);
 two.bars.splice(0,two.bars.length-25);
 await say('refresh the remote scan',/No partial comparison saved/);
});
test('preserve the original explanation and disclose new closes until an explicit refresh',async()=>{
 const {two,say}=grid();
 await say('show a trade opportunity on panel two without switching',/Panel 2 .*4 of 4/s);
 two.bars.push({...two.bars.at(-1),time:two.bars.at(-1).time+3600});
 await say('what passed on the requested panel?',/Passed touch.*Later closes available/s);
 await say('refresh the remote scan',/Previous reading/);
 two.bars.pop();
 await say('refresh the remote scan',/behind the previous reading/);
});
test('a queued scan never follows a swapped panel or hidden chart',async()=>{
 const {p,two,say}=grid();
 const req=tasks.chartRequest('show a trade opportunity on panel two without switching',p.env).review();
 two.state.frame='15m';
 assert.match((await tasks.run(req,p.env)).text,/grid changed/);
 two.cx.visible=()=>false;
 await say('show a trade opportunity on panel two without switching',/No visible panel/);
 assert.equal(two.reads,0);
});
test('an inactive chart reading cannot mark the old active setup or accept a panel change during the read',async()=>{
 const {p,two,say}=grid();
 await p.ask('show a trade opportunity');
 await say('show a trade opportunity on panel two without switching',/Panel 2/);
 await say('what failed?',/Panel 2 .*Failed touch/s);
 assert.equal((await say('mark that setup',/read-only/)).ok,false);
 two.cx.bars=()=>{two.state.frame='5m';return two.bars;};
 await say('refresh the remote scan',/changed while I was reading/);
});
