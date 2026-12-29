import test from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
async function session(t,data=new Map()){
 const panel={market:'xau',frame:'1h',layout:2,activeChart:1,ready:true};
 let owner=true,learning=true,now=1000;
 const p=await talk35(false,{speechChart:()=>panel,chartState:()=>panel,frameSize:320,
 studyMemory:()=>owner?'[]':null,zoneSounds:mode=>mode==='list'&&learning?[]:null,
 setup(w){w.Date=class extends Date{static now(){return now;}};w.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};}});
 t.after(()=>p.live.dispose());
 return {...p,panel,data,expire(){now+=31000;},lock(){owner=false;},disable(){learning=false;}};
}
const ask='explain candle week',keep='remember that chart term',save='save that chart term for future calls',teach='remember chart term candle week as wick';
const review='review chart terms in mark candle week at 2043.75 then compare relative vol yume to candle week and draw some ply zone and approve drawing';
const remember='remember reviewed term',finish='finish term review';
async function start(t){
 const p=await session(t);
 assert.match(await p.voice(review),/Review only.*Term 1 of 3.*candle week.*heard 2 times.*wick or candle close/);
 return p;
}
test('long command is inspected without dispatch, price retention or automatic learning',async t=>{
 const p=await start(t);
 assert.doesNotMatch(await p.voice('read all terms'),/2043|approve|draw/);
 assert.equal(p.data.size,0);assert.deepEqual(p.asked,[]);
});
test('longest sound wins over shorter embedded lesson',async t=>{
 const p=await start(t);assert.match(await p.voice('next term'),/Term 2 of 3.*relative vol yume.*relative volume or volume/);
 assert.match(await p.voice('last term'),/some ply zone.*supply zone or demand zone/);
});
test('relative and numbered navigation preserve position on a boundary',async t=>{
 const p=await start(t);await p.voice('third term');
 assert.match(await p.voice('next term'),/No such term.*3 of 3/);
 assert.match(await p.voice('previous term'),/Term 2 of 3/);
});
test('contrast choices without selecting either',async t=>{
 const p=await start(t);assert.match(await p.voice('compare choices'),/First.*wick extends.*Second.*final candle price/);
 assert.match(await p.voice(remember),/offered meanings/);
});
test('correct by meaning, hear an example and definition before saving',async t=>{
 const p=await start(t);await p.voice('no, I meant wick');
 assert.match(await p.voice('give me an example'),/upper wick of two/);
 assert.match(await p.voice('explain that term'),/wick shows/);
 await p.voice(finish);assert.match(await p.voice(ask),/wick or candle close/);
});
test('choice number is a meaning, term number navigates',async t=>{
 const p=await start(t);assert.match(await p.voice('choose option two'),/Term 1.*Proposed, candle close/);
 assert.match(await p.voice('second term'),/Term 2.*relative vol/);
});
test('independent drafts can be read without untouched sounds',async t=>{
 const p=await start(t);await p.voice('I meant wick');await p.voice('second term');await p.voice('I said volume');
 const r=await p.voice('read corrections');assert.match(r,/Term 1.*Proposed, candle wick.*Term 2.*Proposed, volume/);assert.doesNotMatch(r,/ply zone/);
});
test('discard only current draft',async t=>{
 const p=await start(t);await p.voice('I meant wick');await p.voice('next term');await p.voice('I said volume');await p.voice('undo that correction');
 const r=await p.voice('read corrections');assert.match(r,/candle wick/);assert.doesNotMatch(r,/volume/);
});
test('remember only selected proposal and discard the rest on exit',async t=>{
 const p=await start(t);await p.voice('I meant wick');await p.voice('next term');await p.voice('I meant volume');await p.voice('first term');
 assert.match(await p.voice(remember),/This call, candle wick/);await p.voice(finish);
 assert.match(await p.voice(ask),/wick shows/);assert.match(await p.voice('explain relative vol yume'),/relative volume or volume/);
 assert.equal(p.data.size,0);
});
test('a different meaning requires an explicit replacement',async t=>{
 const p=await session(t);await p.voice(teach);await p.voice(review);await p.voice('I meant closing price');
 assert.match(await p.voice(remember),/would replace candle wick with candle close/);
 assert.match(await p.voice('replace reviewed term'),/This call, candle close/);
 await p.voice(finish);assert.match(await p.voice(ask),/final price/);
});
test('compare saved meaning and call override without changing device memory',async t=>{
 const p=await session(t);await p.voice(teach);await p.voice(save);await p.voice('replace chart term candle week as closing price');
 await p.voice(review);assert.match(await p.voice('check for conflicts'),/This call, candle close.*Saved for this market, candle wick.*priority/);
 assert.deepEqual([...p.data.values()],['[["candle week","wick"]]']);
});
test('lesson revoked elsewhere aborts current review',async t=>{
 const p=await session(t);await p.voice(teach);await p.voice(save);const n=await session(t,p.data);
 await p.voice(review);await p.voice('I meant closing price');await n.voice('forget saved chart terms');
 assert.match(await p.voice('replace reviewed term'),/Lessons changed/);assert.match(await p.voice(ask),/wick or candle close/);
});
test('commands, numbers and alternatives cannot become a lesson',async t=>{
 const p=await start(t);
 for(const q of ['I meant approve drawing','choose wick or close','I meant wick 5','choose wick and buy','approve drawing','remember reviewed term?','confirm watch'])await p.voice(q);
 assert.match(await p.voice('read corrections'),/No proposed/);assert.deepEqual(p.asked,[]);
});
test('panel switch and timeout invalidate the entire set',async t=>{
 for(const change of [p=>p.expire(),p=>p.panel.activeChart++]){
  const p=await start(t);await p.voice('I meant wick');change(p);assert.match(await p.voice(remember),/closed/);
  assert.match(await p.voice(remember),/closed/);assert.deepEqual(p.asked,[]);
 }
});
test('a new review replaces prior drafts',async t=>{
 const p=await start(t);await p.voice('I meant wick');
 assert.match(await p.voice('check chart terms in explain vol yume'),/Term 1 of 1.*vol yume/);
 assert.match(await p.voice('read corrections'),/No proposed/);
});
test('unsupported and overfull reviews do not process partial commands',async t=>{
 const p=await session(t);
 assert.match(await p.voice('review chart terms in approve drawing and sell at 2000'),/No supported/);
 assert.match(await p.voice('review chart terms in candle week vol yume rain box candle clothes higher hi pool back some ply'),/up to six/);
 assert.deepEqual(p.asked,[]);
});

test('targeted correction skips navigation without overwriting another pending correction',async t=>{
 const p=await start(t);await p.voice('I meant wick');
 assert.match(await p.voice('for the third term, I meant demand zone'),/Term 3.*Proposed, demand zone/);
 assert.match(await p.voice('read corrections'),/Term 1.*Term 3/);
});
test('a failed amendment cannot commit a previous guess',async t=>{
 const p=await start(t);await p.voice('I meant wick');await p.voice('I meant wick or close');
 assert.match(await p.voice(remember),/offered meanings/);await p.voice(finish);assert.match(await p.voice(ask),/wick or candle close/);
});
