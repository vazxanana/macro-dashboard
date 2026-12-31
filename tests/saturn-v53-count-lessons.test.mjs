import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const phrase='draft a box over twenty tree candles';
async function setup(t){
 let now=1000;
 const state={market:'xau',frame:'1h',activeChart:1,layout:1,ready:true};
 const p=await talk35(false,{speechChart:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now;}}}});
 t.after(()=>p.live.dispose());
 const teach=async()=>{
  assert.match(await p.voice(phrase),/mean 23/);
  assert.match(await p.voice('thirty three'),/remember that correction/);
  assert.match(await p.voice('remember that correction'),/suggest 33/);
  await p.voice('cancel');
 };
 return {...p,state,teach,advance:n=>now+=n};
}
for(const [word,n] of [['twenty tree',23],['thirty won',31],['forty-for',44],['fifty too',52],['ate',8],['sixty fore',64],['seventy to',72]])
 test('confirm uncertain window '+word,async t=>{
  const p=await setup(t);
  const r=await p.voice('draft a box over '+word+' candles');
  assert.ok(r.includes('mean '+n+' candles'),r);
  for(const answer of ['yes','preview drawings','approve drawing','use that count then approve drawing'])await p.voice(answer);
  assert.deepEqual(p.asked,[]);assert.match(await p.voice('use that count'),/preview drawings/);
  await p.voice('preview drawings');assert.deepEqual(p.asked,['draw a box around the last '+n+' candles']);
 });
test('correct once then reuse explicitly in a later draft',async t=>{
 const p=await setup(t);await p.teach();
 assert.match(await p.voice(phrase),/taught me 33/);
 assert.match(await p.voice('review drawing corrections'),/twenty tree.*33/);
 await p.voice('preview drawings');assert.deepEqual(p.asked,[]);
 await p.voice('use that count');await p.voice('preview drawings');
 assert.deepEqual(p.asked,['draw a box around the last 33 candles']);
});
test('misheard follow-up to an incomplete draft can be corrected',async t=>{
 const p=await setup(t);await p.voice('draft a box');assert.match(await p.voice('ate'),/mean 8/);
 assert.match(await p.voice('no, twelve'),/remember that correction/);
 await p.voice('remember that correction');await p.voice('cancel');
 await p.voice('draft demand');assert.match(await p.voice('ate'),/taught me 12/);
});
test('low suggestions cannot bypass the minimum for demand',async t=>{
 const p=await setup(t);assert.match(await p.voice('draft demand over ate candles'),/10 to 300/);
 await p.voice('use that count');await p.voice('preview drawings');assert.deepEqual(p.asked,[]);
});
for(const field of ['market','frame','activeChart','layout','expired','clock','hangup'])test('drawing corrections isolated on '+field,async t=>{
 const p=await setup(t);await p.teach();
 if(field==='expired')p.advance(600000);
 else if(field==='clock')p.advance(-1);
 else if(field==='hangup'){p.tap();await p.flush();await p.start();}
 else p.state[field]='other';
 assert.match(await p.voice(phrase),/mean 23/);
});
for(const action of ['undo','double the box','forget drawing corrections'])test('invalidate pending lesson on '+action,async t=>{
 const p=await setup(t);await p.voice(phrase);await p.voice('thirty three');await p.voice(action);
 assert.match(await p.voice('remember that correction'),/first/);
 assert.match(await p.voice('review drawing corrections'),/No drawing/);
});
test('clear learned suggestion before accepting it',async t=>{
 const p=await setup(t);await p.teach();await p.voice(phrase);
 await p.voice('forget drawing corrections');assert.match(await p.voice('review drawings'),/mean 23/);
});
test('two uncertain counts advance independently',async t=>{
 const p=await setup(t);await p.voice(phrase+' then a midpoint over ate candles');
 assert.match(await p.voice('use that count'),/midpoint.*mean 8/);
 assert.match(await p.voice('use that count'),/box, 23.*midpoint, 8/);
 assert.deepEqual(p.asked,[]);
});
test('an expired suggestion cannot silently switch to a different count',async t=>{
 const p=await setup(t);await p.teach();p.advance(599000);
 assert.match(await p.voice(phrase),/taught me 33/);p.advance(1000);
 assert.match(await p.voice('use that count'),/check the count again.*mean 23/);
 await p.voice('preview drawings');assert.deepEqual(p.asked,[]);
 assert.match(await p.voice('use that count'),/box, 23/);
});
test('an unconfirmed correction is never reused',async t=>{
 const p=await setup(t);await p.voice(phrase);await p.voice('thirty three');
 await p.voice('yes');await p.voice('cancel');assert.match(await p.voice(phrase),/mean 23/);
});
test('lessons never override a clear number',async t=>{
 const p=await setup(t);await p.teach();
 assert.match(await p.voice('draft a box over twenty three candles'),/box, 23/);
});
