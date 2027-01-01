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
async function focused(){
 const {p,two,three}=await differences();
 const ask=async(q,re)=>{
   const result=await p.ask(q);
   assert.match(result.text,re,q);
   return result;
 };
 await ask('mark all price differences',/Select panel 2 or 3/);
 assert.equal(p.state.activeChart,1);
 p.state.market='xau';p.state.activeChart=2;
 return {p,two,three,ask};
}
test('label selected high differences at active prices with original numbers and explicit approval',async()=>{
 const {p,two,three,ask}=await focused();
 await ask('mark the largest two high differences on panel three',/Select panel 3/);
 await ask('mark the largest two high differences',/Preview.*Panel 2 .*H1, H2.*approve drawing/s);
 await ask('highlight the last low difference?',/L3.*No preview changed/s);
 await ask('review the marker preview',/H1, H2.*Approval is still pending/s);
 assert.deepEqual([p.layers.length,two.layers.length,three.layers.length],[0,0,0]);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.deepEqual([p.layers.length,two.layers.length,three.layers.length],[0,1,0]);
 await ask('explain difference marker two',/Difference 2 of 3.*high .*spread 0.5/s);
 await ask('inspect mismatch marker three',/not visible/);
});
test('verdict-changing selection discloses its hypothetical basis and cancellation has no effect',async()=>{
 const {two,ask}=await focused();
 await ask('mark decisive candles',/1 verdict-changing difference.*V3.*hypothetical/s);
 await ask('cancel preview',/Difference markers cancelled/);
 await ask('mark the first 31 differences',/1 to 30/);
 await ask('mark the first two low differences',/Only 1 matching/);
 assert.equal(two.layers.length,0);
});
test('a stale source on either panel invalidates approval, including a change during attachment',async()=>{
 for(const during of [false,true]){
  const {p,two,three,ask}=await focused();
  await ask('first low difference',/Difference 3/);
  await ask('mark that difference',/L3/);
  if(during){
   const attach=two.cx.series.attachPrimitive;
   two.cx.series.attachPrimitive=layer=>{attach(layer);three.bars.at(-2).high++;};
  }else three.bars.at(-2).high++;
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(two.layers.length,0);
 }
});
test('a change to the selected mismatch cannot approve the earlier marker',async()=>{
 const {p,two,ask}=await focused();
 await ask('first price difference',/Difference 1/);
 await ask('mark this difference',/Δ1/);
 await ask('next price difference',/Difference 2/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(two.layers.length,0);
});
