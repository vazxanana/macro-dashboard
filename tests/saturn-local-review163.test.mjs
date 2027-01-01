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
async function marked(cmd='mark all price differences'){
 const g=await focused();
 await g.ask(cmd,/Preview/);
 const result=await g.p.ask('approve drawing');
 assert.equal(result.ok,true,result.text);
 assert.equal(g.two.layers.length,1);
 return g;
}
test('reopen markers after the comparison expires and compare exact observed fields',async()=>{
 const {p,two,three,ask}=await marked();
 p.setNow(131000);
 three.bars.at(-10).high=two.bars.at(-10).high;
 three.bars.at(-5).high+=1;
 three.bars.at(-2).low=8;
 await ask('review difference markers',/1 resolved, 2 still different, 0 missing.*Marker 1 .*resolved.*Marker 2 .*widened.*Marker 3 .*narrowed/s);
 await ask('first widened difference marker',/Marker 2 .*high .*spread 0.5 → 1.5/s);
 await ask('which prices changed?',/open .*high .*low .*close /s);
 await ask('next difference marker',/selection is unchanged/);
 await ask('first resolved difference marker',/Marker 1 .*spread 0.5 → 0/s);
 assert.equal(two.layers.length,1);
});
test('exclude forming candles, ambiguous timestamps and omitted bars from resolution counts',async()=>{
 const {three,ask}=await marked();
 three.bars.pop();
 three.bars.splice(191,1);
 const b=three.bars.find(c=>c.time===1700000000+196*3600);
 three.bars.splice(three.bars.indexOf(b),0,{...b});
 await ask('recheck the marked differences',/0 resolved, 0 still different, 3 missing/);
 await ask('last missing difference marker',/Marker 3 .*missing evidence on panel 3.*unknown/s);
});
test('field labels track only the chosen difference and retain original numbering',async()=>{
 const {two,three,ask}=await marked('mark the last high difference');
 three.bars.at(-5).high=two.bars.at(-5).high;
 three.bars.at(-5).low-=1;
 await ask('review difference markers on drawing one',/1 resolved.*Marker 2 /s);
 await ask('explain marked difference two',/high .*spread 0.5 → 0/);
 await ask('inspect marked difference one',/selection is unchanged/);
});
test('hold a navigation request to the displayed review, chart identity and original deadline',async()=>{
 const {p,three,ask}=await marked();
 await ask('review difference markers',/3 still different/);
 const old=tasks.setupReviewTurn('first marked difference',p.env);
 await ask('last marked difference',/Marker 3 /);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 three.state.frame='15m';
 await ask('compare the marker prices',/Panel 3 changed/);
 three.state.frame='1h';
 p.setNow(121000);
 await ask('previous marked difference',/expired/);
});
