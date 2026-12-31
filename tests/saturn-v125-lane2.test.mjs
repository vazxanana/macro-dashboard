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
async function learned(t,data){
 const p=await session(t,data);
 assert.match(await p.voice(ask),/wick or candle close/);
 assert.match(await p.voice('I meant wick'),/wick shows/);
 assert.match(await p.voice(keep),/this call.*means candle wick/);
 return p;
}
async function persisted(t){
 const p=await learned(t);assert.match(await p.voice(save),/Saved for explanations on xau/);return p;
}
test('correction alone is one use',async t=>{
 const p=await session(t);await p.voice(ask);await p.voice('I meant wick');
 assert.match(await p.voice(ask),/wick or candle close/);assert.equal(p.data.size,0);
});
test('opt-in call lesson handles another definition cue and a practical follow-up',async t=>{
 const p=await learned(t);assert.match(await p.voice('what does candle week mean?'),/wick shows/);
 assert.match(await p.voice('give me an example'),/wick/i);
 assert.deepEqual(p.asked,[]);assert.equal(p.data.size,0);
});
test('direct teaching resolves both sides independently in a comparison',async t=>{
 const p=await session(t);await p.voice(teach);await p.voice('remember chart term vol yume as volume');
 assert.match(await p.voice('compare candle week and vol yume'),/wick shows.*Volume describes/);
 assert.deepEqual(p.asked,[]);
});
test('one-off alternative does not retrain the binding',async t=>{
 const p=await learned(t);await p.voice(ask);assert.match(await p.voice('no, the other one'),/final price/);
 assert.match(await p.voice(ask),/wick shows/);
});
test('why explains call provenance',async t=>{
 const p=await learned(t);await p.voice(ask);assert.match(await p.voice('why did you use that chart term?'),/candle week means candle wick.*this panel/);
});
test('conflicts need explicit replacement',async t=>{
 const p=await learned(t);assert.match(await p.voice('remember chart term candle week as closing price'),/replace chart term/);
 assert.match(await p.voice(ask),/wick shows/);
 await p.voice('replace chart term candle week as closing price');assert.match(await p.voice(ask),/final price/);
});
test('individual call revocation keeps other lessons',async t=>{
 const p=await learned(t);await p.voice('remember chart term vol yume as volume');
 await p.voice('forget chart term candle week');assert.match(await p.voice(ask),/wick or candle close/);
 assert.match(await p.voice('volume'),/closed|term/);assert.match(await p.voice('review chart terms'),/vol yume means volume/);
});
test('panel and call isolation',async t=>{
 const p=await learned(t);p.panel.activeChart=2;assert.match(await p.voice(ask),/wick or candle close/);
 const n=await session(t,p.data);assert.match(await n.voice(ask),/wick or candle close/);
});
test('explicit future save only stores vocabulary identifiers, reused after remount',async t=>{
 const p=await persisted(t);assert.deepEqual([...p.data.values()],['[["candle week","wick"]]']);
 const n=await session(t,p.data);assert.match(await n.voice(ask),/wick shows/);
 assert.match(await n.voice('why did you use that chart term?'),/saved it for this market/);
});
test('review does not leak saved meaning across markets',async t=>{
 const p=await persisted(t);assert.match(await p.voice('review saved chart terms'),/xau.*candle wick/);
 p.panel.market='eur';assert.match(await p.voice('review saved chart terms'),/None/);
 assert.match(await p.voice(ask),/wick or candle close/);
});
test('forget a device mapping across open sessions',async t=>{
 const p=await persisted(t),n=await session(t,p.data);await p.voice('forget saved chart term candle week');
 assert.match(await n.voice(ask),/wick or candle close/);assert.equal(p.data.size,0);
});
test('forget all saved chart terms restores choices',async t=>{
 const p=await persisted(t);await p.voice('forget saved chart terms');assert.match(await p.voice(ask),/wick or candle close/);
});
test('persistent conflict requires explicit revocation',async t=>{
 const p=await persisted(t);await p.voice('replace chart term candle week as closing price');
 assert.match(await p.voice(save),/Forget the saved chart term first/);await p.voice('forget chart terms');
 assert.match(await p.voice(ask),/wick shows/);
});
test('owner and learning gates rechecked on use',async t=>{
 const p=await persisted(t);p.lock();assert.match(await p.voice(ask),/wick or candle close/);
 const n=await session(t,p.data);n.disable();assert.match(await n.voice(ask),/wick or candle close/);
});
test('stale or moved correction cannot be remembered by pointer',async t=>{
 for(const change of [p=>p.expire(),p=>p.panel.activeChart++]){
  const p=await session(t);await p.voice(ask);await p.voice('first one');change(p);await p.voice(keep);
  assert.match(await p.voice('review chart terms'),/None/);
 }
});
test('exact words, unsupported terms, mixed commands and approval targets are not lessons',async t=>{
 const p=await session(t);
 for(const q of ['remember chart term fib as fibonacci retracement','remember chart term candle week as approve drawing','remember chart term approve drawing as wick','remember chart term candle week as volume','remember chart term candle week as wick and buy','remember chart term candle week as wick?','remember chart term candle week as wick 5'])await p.voice(q);
 assert.match(await p.voice('review chart terms'),/None/);assert.deepEqual(p.asked,[]);
});
test('invalid saved payload cannot inject action text',async t=>{
 const p=await persisted(t);p.data.set([...p.data.keys()][0],'[["candle week","approve drawing"]]');
 assert.match(await p.voice(ask),/wick or candle close/);assert.deepEqual(p.asked,[]);
});
test('an unrelated explicit action is never rewritten using an explanation lesson',async t=>{
 const p=await learned(t);await p.voice('draw candle week');
 assert.ok(p.asked.every(q=>q==='draw candle week'));assert.doesNotMatch(p.spoken.join(' '),/wick shows/);
});

test('spoken instructions are local and do not enroll',async t=>{
 const p=await session(t);
 assert.match(await p.voice('how do I teach you a chart term?'),/remember that chart term.*future calls.*only affect explanations/i);
 assert.deepEqual(p.asked,[]);assert.equal(p.data.size,0);
});
test('owner can erase damaged lessons after disabling learning',async t=>{
 const p=await persisted(t);p.data.set([...p.data.keys()][0],'{');p.disable();
 assert.match(await p.voice('forget saved chart terms'),/Cleared saved/);assert.equal(p.data.size,0);
});
test('non-owner cannot clear owner data',async t=>{
 const p=await persisted(t);p.lock();assert.match(await p.voice('forget saved chart terms'),/could not verify/);assert.equal(p.data.size,1);
});
test('device deletion preserves separate call lesson',async t=>{
 const p=await persisted(t);await p.voice('teach chart term vol yume means volume');
 await p.voice('forget saved chart terms');assert.match(await p.voice('explain vol yume'),/Volume describes/);
});
