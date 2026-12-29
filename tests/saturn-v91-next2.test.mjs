import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const chart={market:'xau',frame:'1h',activeChart:1,layout:1,ready:true};
 let now=100000,preview=null;
 const p=await talk35(false,{speechChart:()=>chart,zonePreview:()=>preview,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>p.live.dispose());
 return {...p,chart,expire:()=>now+=30000,change:()=>preview={}};
}
async function confirm(p,request){
 assert.deepEqual(p.asked,[]);
 await p.voice('confirm chart switch');
 assert.deepEqual(p.asked,request?[request]:[]);
}
for(const heard of ['cold','gould','sliver','silva','brant','nas duck','you row dollar']){
 test('never infer a market from '+heard,async t=>{
  const p=await session(t);
  assert.match(await p.voice('Show '+heard+' on fifteen minutes'),/fifteen minutes.*Which market/);
  for(const a of ['yes','confirm chart switch'])assert.match(await p.voice(a),/Which market/);
  assert.match(await p.voice('I meant silver'),/Silver.*fifteen minutes.*confirm/);
  await confirm(p,'show xagusd 15m');
 });
}
test('timeframe in the symbol slot never uses the active market',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show symbol four hours'),/four hours.*Which market/);
 assert.match(await p.voice('five minutes'),/five minutes.*Which market/);
 assert.match(await p.voice('The symbol is X A G U S D'),/Silver.*five minutes.*confirm/);
 await confirm(p,'show xagusd 5m');
});
test('both fields uncertain need independent answers',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show sliver for hours'),/Which market/);
 assert.match(await p.voice('gold'),/Gold.*Which timeframe/);
 assert.match(await p.voice('one hour'),/Gold.*one hour.*confirm/);
 await confirm(p,'show xauusd 1h');
});
for(const heard of ['gold gold','gol- gold','gold, um gold','cold, no, gold']){
 test('complete restart '+heard+' requires its own readback',async t=>{
  const p=await session(t);
  assert.match(await p.voice('Show '+heard+' daily'),/Gold.*daily.*confirm/);
  await confirm(p,'show xauusd 1d');
 });
}
test('incomplete instrument waits for a new spoken fragment',async t=>{
 const p=await session(t);
 assert.equal(await p.voice('Show sil...'),'');
 assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('silver weekly'),/Silver.*weekly.*confirm/);
 await confirm(p,'show xagusd 1w');
});
test('pause during spelling preserves time but holds the switch',async t=>{
 const p=await session(t);
 await p.voice('Show cold one hour');
 assert.equal(await p.voice('X A G'),'');
 assert.match(await p.voice('U S D'),/Silver.*one hour.*confirm/);
 await confirm(p,'show xagusd 1h');
});
test('ambiguous correction retires a previously confirmable target',async t=>{
 const p=await session(t);
 await p.voice('show symbol X A U U S D one hour');
 assert.match(await p.voice('No, I meant sliver'),/one hour.*Which market/);
 assert.match(await p.voice('confirm chart switch'),/Which market/);
 assert.match(await p.voice('silver'),/Silver.*one hour.*confirm/);
 await confirm(p,'show xagusd 1h');
});
test('two named alternatives require the user to say one market',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show gold or silver daily'),/daily.*Which market/);
 assert.match(await p.voice('gold'),/Gold.*daily.*confirm/);
 await confirm(p,'show xauusd 1d');
});
for(const q of ['cold and remove all drawings','gold gold one hour then approve drawing','sliver, no, gold and delete everything','sil gold weekly','gold or silver daily and open oil']){
 test('reject mixed restart '+q,async t=>{
  const p=await session(t);
  await p.voice('Show '+q);
  await confirm(p);
 });
}
for(const reason of ['expiry','preview','panel','mixed','conflict','cancel']){
 test('reject stale or invalid repair after '+reason,async t=>{
  const p=await session(t);
  await p.voice('Show cold one hour');
  if(reason==='expiry')p.expire();
  if(reason==='preview')p.change();
  if(reason==='panel')p.chart.activeChart++;
  await p.voice(({mixed:'silver then remove everything',conflict:'silver weekly',cancel:'cancel chart switch'})[reason]||'gold');
  await confirm(p);
 });
}
test('inline uncertain market invalidates the first name but retains the interval',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show gold one hour, I meant sliver'),/one hour.*Which market/);
 assert.match(await p.voice('confirm chart switch'),/Which market/);
 assert.match(await p.voice('silver'),/Silver.*one hour.*confirm/);
 await confirm(p,'show xagusd 1h');
});
test('a currency pair can pause after its first currency',async t=>{
 const p=await session(t);
 await p.voice('Show euro doller daily');
 assert.equal(await p.voice('E U R'),'');
 assert.match(await p.voice('U S D'),/E U R.*U S D.*daily.*confirm/);
 await confirm(p,'show eurusd 1d');
});
test('an exact index code remains available',async t=>{
 const p=await session(t);
 assert.match(await p.voice('Show symbol NAS 100 daily'),/Nasdaq.*daily.*confirm/);
 await confirm(p,'show nas100 1d');
});
