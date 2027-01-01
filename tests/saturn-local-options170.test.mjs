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
const request='show a trade opportunity on gold one hour and explain why';
test('match visible panels by requested fields and resolve a tie explicitly',async()=>{
 const {p,two,three,say}=grid();
 await say(request,/Select the requested chart/);
 await say('which panel is closest to my scan?',/closest options tie.*1\. panel 2.*2\. panel 3.*market xau → xag/s);
 await say('use the closest scan option',/equally close/);
 await say('compare scan options one and two',/Panel • 2 vs 3.*Market • both xau.*0 vs 0/s);
 await say('use scan option one?',/Would use panel 2/);
 await say('preview the second scan option',/Would use panel 3/);
 await say('use the second scan option',/Requested panel 3.*all checks/);
 await say('undo scan correction',/Panel 3 → any/);
 assert.deepEqual([p.reads,two.reads,three.reads],[0,0,0]);
});
test('preserve selected constraints and original expiry without switching charts',async()=>{
 const {p,two,three,say}=grid();
 two.state.frame='15m';
 await say(request,/Select the requested chart/);
 const a=await say('show scan alternatives keeping market and interval',/1\. panel 3/);
 assert.doesNotMatch(a.text,/2\. panel/);
 await say('use panel two from the scan alternatives',/outside the listed/);
 p.setNow(118000);
 await say('use the closest scan option',/panel 3.*3 seconds/);
 p.setNow(121000);await say('show scan alternatives',/expired/);
 assert.equal(p.reads+two.reads+three.reads,0);
});
test('invalidate choices after visibility, metadata or ranking changes',async()=>{
 const {p,two,three,say}=grid();
 await say(request,/Select the requested chart/);
 await say('show scan alternatives',/closest options tie/);
 two.cx.visible=()=>false;
 await say('use scan option one',/again/);
 await say('find closest panels',/1\. panel 3/);
 const old=tasks.chartRequest('use scan option one',p.env).review();
 await say('show scan alternatives keeping market',/1\. panel 3/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 three.state.frame='15m';
 await say('preview scan option one',/again/);
 three.cx.replay=()=>true;
 await say('find closest panels keeping market',/No visible panel/);
 await say('find closest panels keeping panel',/no fixed panel/);
 assert.equal(p.reads+two.reads+three.reads,0);
});
