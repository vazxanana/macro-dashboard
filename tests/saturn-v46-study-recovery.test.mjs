import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const fused='Set up Gold 1 hour with the M820 and RSI14.';
test('A fused study in local Whisper output leaves its indicator and period unresolved',async t=>{
 const a=await talk35();t.after(()=>a.live.dispose());
 assert.match(await a.voice(fused),/m820.*study 1.*indicator and its period/i);
 assert.deepEqual(a.asked,[]);
 assert.match(await a.voice('EMA20.'),/draft started.*ema 20.*rsi 14/i);
 assert.deepEqual(a.asked,[]);await a.voice('Preview it.');
 assert.deepEqual(a.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('The correction chooses the period and family even when neither matches the digits heard',async t=>{
 const a=await talk35();t.after(()=>a.live.dispose());
 assert.match(await a.voice('Set up gold one hour with RSI14 and M850 and ATR10'),/study 2/i);
 assert.match(await a.voice('SMA 35'),/rsi 14.*sma 35.*atr 10/i);
 await a.voice('Preview it');
 assert.deepEqual(a.asked,['preview chart setup: show gold 1h then add rsi 14 then add sma 35 then add atr 10']);
});
test('Two unresolved studies require two explicit answers before preview',async t=>{
 const a=await talk35();t.after(()=>a.live.dispose());
 await a.voice('Set up gold one hour with M820 and M850 and RSI14');
 assert.match(await a.voice('EMA20'),/study 2/i);
 assert.match(await a.voice('HMA50'),/ema 20.*hma 50.*rsi 14/i);
 assert.deepEqual(a.asked,[]);
});
test('A bare period, approval or mixed command cannot fill an unknown indicator',async t=>{
 for(const phrase of ['20','Approve drawing','EMA20 then clear drawings','EMA501']){
  const a=await talk35();t.after(()=>a.live.dispose());
  await a.voice(fused);await a.voice(phrase);
  assert.deepEqual(a.asked,[],phrase);
 }
});
test('A repeated mishearing and a bare number allow another attempt without losing RSI',async t=>{
 const a=await talk35();t.after(()=>a.live.dispose());
 await a.voice(fused);
 assert.match(await a.voice('M820'),/indicator name and period together/i);
 assert.match(await a.voice('20'),/period 20.*which indicator/i);
 assert.deepEqual(a.asked,[]);
 await a.voice('EMA 20');assert.deepEqual(a.asked,[]);
 await a.voice('Preview it');assert.deepEqual(a.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
async function taught(t,options={}){
 const a=await talk35(false,options);t.after(()=>a.live.dispose());
 await a.voice(fused);
 assert.match(await a.voice('EMA20 and remember this correction'),/remember that correction for this call/i);
 await a.voice('Discard voice setup');return a;
}
test('An explicit correction is offered only and the accepted draft still needs preview',async t=>{
 const a=await taught(t);
 assert.match(await a.voice(fused),/last time.*ema 20/i);
 assert.match(await a.voice('Yes'),/use that correction/i);
 assert.match(await a.voice('Use that correction.'),/draft started.*ema 20.*rsi 14/i);
 assert.deepEqual(a.asked,[]);
 await a.voice('Preview it');assert.deepEqual(a.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('No transfer to a different market, interval, or digit sequence',async t=>{
 for(const q of [fused.replace('Gold','Silver'),fused.replace('1 hour','4 hours'),fused.replace('820','850')]){
  const a=await taught(t);
  assert.match(await a.voice(q),/repeat just that indicator/i);
  assert.match(await a.voice('Use that correction'),/unavailable/i);
  assert.deepEqual(a.asked,[]);
 }
});
test('Review and erase preserve the pending setup but invalidate its suggested value',async t=>{
 const a=await taught(t);
 assert.match(await a.voice('Review study corrections'),/gold.*m820.*ema 20/i);
 await a.voice(fused);
 assert.match(await a.voice('Forget study corrections'),/cleared/i);
 assert.match(await a.voice('Use that correction'),/unavailable/i);
 assert.match(await a.voice('SMA 10'),/draft started.*sma 10.*rsi 14/i);
 assert.deepEqual(a.asked,[]);
});
test('An explicit conflicting answer retires a stale suggestion without remembering its replacement',async t=>{
 const a=await taught(t);await a.voice(fused);
 assert.match(await a.voice('WMA 25'),/draft started.*wma 25/i);
 await a.voice('discard voice setup');
 assert.match(await a.voice(fused),/repeat just that indicator/i);
});
test('Skipping a suggestion does not authorize a later acceptance in that turn',async t=>{
 const a=await taught(t);await a.voice(fused);
 assert.match(await a.voice('Skip that correction'),/name and period/i);
 assert.match(await a.voice('Use that correction'),/unavailable/i);
 assert.deepEqual(a.asked,[]);
});
test('No declines a suggestion for the current question even after an invalid reply',async t=>{
 const a=await taught(t);await a.voice(fused);
 assert.match(await a.voice('No'),/name and period/i);
 assert.doesNotMatch(await a.voice('20'),/last time/i);
 assert.match(await a.voice('Use that correction'),/unavailable/i);
 assert.match(await a.voice('No, I meant SMA30'),/draft started.*sma 30.*rsi 14/i);
});
test('Expired suggestions cannot create a draft or submit an action',async t=>{
 let now=Date.now();
 const a=await taught(t,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 await a.voice(fused);now+=30000;
 assert.match(await a.voice('Accept that correction'),/expired/i);
 assert.deepEqual(a.asked,[]);
});
function memory(raw='[]'){
 return value=>{if(value!==undefined)raw=value??'[]';return raw;};
}
async function savedCall(t,store,options={}){
 const a=await talk35(false,{...options,correctionMemory:store});t.after(()=>a.live.dispose());return a;
}
test('Only an explicit future-call request stores an exact chart correction and reuse still requires preview',async t=>{
 const store=memory(),a=await taught(t,{correctionMemory:store});
 assert.equal(store(),'[]');
 assert.match(await a.voice('Save study corrections for future calls'),/30 days/);
 const [[key,name,period,at]]=JSON.parse(store());
 assert.deepEqual([key,name,period],['gold 1h • m820','EMA','20']);assert.ok(Number.isSafeInteger(at));
 a.live.end();
 const b=await savedCall(t,store);
 assert.match(await b.voice('Review saved study corrections'),/gold.*ema 20/i);
 assert.match(await b.voice(fused),/saved correction.*ema 20/i);
 assert.match(await b.voice('Use that correction'),/draft started/i);assert.deepEqual(b.asked,[]);
 await b.voice('Preview it');
 assert.deepEqual(b.asked,['preview chart setup: show gold 1h then add ema 20 then add rsi 14']);
});
test('Device suggestions respect market, timeframe, heard digits and independent users',async t=>{
 const store=memory(),a=await taught(t,{correctionMemory:store});
 await a.voice('Save study corrections for future calls');
 for(const q of [fused.replace('Gold','Silver'),fused.replace('1 hour','4 hours'),fused.replace('820','850'),fused]){
  const b=await savedCall(t,q===fused?memory():store);
  assert.match(await b.voice(q),/repeat just that indicator/i);
 }
});
test('Age out just the expired record and never renew it on review',async t=>{
 const now=Date.now(),day=86400000,kept=['gold 1h • m850','HMA','50',now-day];
 const store=memory(JSON.stringify([['gold 1h • m820','EMA','20',now-30*day],kept]));
 const a=await savedCall(t,store,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 assert.match(await a.voice('Review saved study corrections'),/hma 50/i);
 assert.deepEqual(JSON.parse(store()),[kept]);
 assert.match(await a.voice(fused),/repeat just that indicator/i);
});
test('Deleting or changing an offered device correction in a second tab prevents acceptance',async t=>{
 for(const change of ['delete','replace','expire']){
  let now=Date.now();
  const store=memory(JSON.stringify([['gold 1h • m820','EMA','20',now-30*86400000+1000]]));
  const a=await savedCall(t,store,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  assert.match(await a.voice(fused),/saved correction/);
  if(change==='delete')store(null);
  if(change==='replace')store(JSON.stringify([['gold 1h • m820','SMA','30',now]]));
  if(change==='expire')now+=1000;
  assert.match(await a.voice('Use that correction'),/unavailable/i,change);assert.deepEqual(a.asked,[]);
 }
});
test('Selective device removal keeps other keys and the unfinished chart setup',async t=>{
 const now=Date.now(),kept=['silver 1h • m820','SMA','30',now];
 const store=memory(JSON.stringify([['gold 1h • m820','EMA','20',now],kept]));
 const a=await savedCall(t,store);await a.voice(fused);
 assert.match(await a.voice('Forget that saved correction'),/removed/i);
 assert.deepEqual(JSON.parse(store()),[kept]);
 assert.match(await a.voice('RSI 35'),/draft started.*rsi 35.*rsi 14/i);
 assert.match(await a.voice('Forget saved study corrections'),/cleared/i);assert.equal(store(),'[]');
});
test('Untrusted stored data stays out of speech and can be cleared without parsing',async t=>{
 const now=Date.now(),valid=['gold 1h • m820','EMA','20',now];
 for(const invalid of ['broken',JSON.stringify([valid,valid]),...[
  ['private message','SMA','50',now],[valid[0],'apply','50',now],[valid[0],'EMA','501',now],
  [valid[0],'EMA','20',now+86400000],[...valid,'extra']
 ].map(row=>JSON.stringify([row]))]){
  const store=memory(invalid),a=await savedCall(t,store);
  assert.match(await a.voice('Review saved study corrections'),/couldn.t verify/i);
  assert.equal(store(),invalid);
  assert.match(await a.voice(fused),/repeat just that indicator/i);
  await a.voice('Forget saved study corrections');assert.equal(store(),'[]');
 }
});
test('A failed save leaves the in-call choice usable and reports failure',async t=>{
 const a=await taught(t,{correctionMemory:value=>{if(value!==undefined)throw Error('private');return '[]';}});
 assert.match(await a.voice('Save study corrections for future calls'),/couldn.t verify/i);
 assert.match(await a.voice(fused),/last time.*ema 20/i);
});
test('No correction survives ending Talk or enters the pronunciation store',async t=>{
 const writes=[];
 const a=await taught(t,{studyMemory:value=>{if(value)writes.push(value);return '[]';}});
 await a.voice('Save study pronunciations for future calls');
 assert.deepEqual(writes,[]);
 a.live.end();await a.start();
 assert.match(await a.voice(fused),/repeat just that indicator/i);
 assert.deepEqual(a.asked,[]);
});
test('A remembered correction cannot duplicate another requested indicator',async t=>{
 const a=await taught(t);
 assert.match(await a.voice(fused.replace('RSI14','EMA20')),/repeat just that indicator/i);
 assert.match(await a.voice('EMA20 and remember this correction'),/already in the setup/i);
 assert.match(await a.voice('RSI 14'),/draft started.*rsi 14.*ema 20/i);
});
test('A single correction can be replaced explicitly, and forgetting it leaves other labels intact',async t=>{
 const a=await taught(t);
 await a.voice(fused);await a.voice('SMA30 and remember that correction');await a.voice('Discard voice setup');
 await a.voice(fused.replace('820','850'));await a.voice('HMA50 and remember this correction');await a.voice('Discard voice setup');
 assert.match(await a.voice(fused),/last time.*sma 30/i);
 await a.voice('Forget that correction');
 const current=await a.voice('Review study corrections');
 assert.match(current,/hma 50/i);assert.doesNotMatch(current,/sma 30/i);
});
function savedList(n=6){
 return Array.from({length:n},(_,i)=>['gold 1h • m8'+(20+i),'EMA',String(20+i),Date.now()]);
}
test('Review four at a time, navigate both ways and edit only the numbered item on the displayed page',async t=>{
 const rows=savedList(),store=memory(JSON.stringify(rows)),a=await savedCall(t,store);
 const first=await a.voice('Review saved study corrections');
 assert.match(first,/page 1 of 2.*m823/i);assert.doesNotMatch(first,/m824/);
 assert.match(await a.voice('Previous saved corrections'),/no previous/i);
 assert.match(await a.voice('Next saved corrections'),/page 2.*m824.*m825/i);
 assert.match(await a.voice('Next saved corrections'),/no next/i);
 assert.match(await a.voice('Forget saved correction three'),/current page/i);
 assert.match(await a.voice('Previous saved corrections'),/page 1/i);
 await a.voice('Next saved corrections');
 assert.match(await a.voice('Change saved correction number two to SMA30'),/m825 as sma 30/i);
 const after=JSON.parse(store());assert.deepEqual(after.slice(0,5),rows.slice(0,5));
 assert.deepEqual(after[5].slice(0,3),[rows[5][0],'SMA','30']);
 assert.match(await a.voice('Forget saved correction 1'),/fresh list/i);
 await a.voice('Review saved study corrections');
 assert.match(await a.voice('Forget saved correction 2'),/removed.*m821/i);
 assert.deepEqual(JSON.parse(store()),after.filter((_,i)=>i!==1));assert.deepEqual(a.asked,[]);
});
test('Saved list edits reject stale pages after another tab changes order, timeout or a new call',async t=>{
 let now=Date.now()+100;
 const rows=savedList(),store=memory(JSON.stringify(rows)),a=await savedCall(t,store,{setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 for(const reason of ['order','age','call']){
  await a.voice('Review saved study corrections');
  if(reason==='order')store(JSON.stringify(rows.reverse()));
  if(reason==='age')now+=120000;
  if(reason==='call'){a.live.end();await a.start();}
  assert.match(await a.voice('Forget saved correction one'),/fresh list/i,reason);
  assert.deepEqual(JSON.parse(store()),rows);
 }
});
test('Invalid edits preserve storage and a new valid correction requires a new offer',async t=>{
 const rows=savedList(1),store=memory(JSON.stringify(rows)),a=await savedCall(t,store);
 await a.voice(fused);await a.voice('Review saved study corrections');
 for(const words of ['EMA','EMA 501','EMA 20 and RSI 14','SMA 20 on 4 hours','RSI 0']){
  assert.match(await a.voice('Change saved correction one to '+words),/one indicator/i,words);
  assert.deepEqual(JSON.parse(store()),rows);
 }
 assert.match(await a.voice('Change saved correction one to HMA 50'),/hma 50/i);
 assert.match(await a.voice('Use that correction'),/unavailable.*hma 50/i);
 assert.match(await a.voice('Use that correction'),/draft started.*hma 50.*rsi 14/i);
 assert.deepEqual(a.asked,[]);
});
test('A concurrent write between checking the list and deleting an item is preserved',async t=>{
 const rows=savedList(),store=memory(JSON.stringify(rows));let reads=0;
 const a=await savedCall(t,v=>{if(v===undefined&&++reads===3)store(JSON.stringify(rows.reverse()));return store(v);});
 await a.voice('Review saved study corrections');
 assert.match(await a.voice('Forget saved correction one'),/couldn.t verify/i);
 assert.deepEqual(JSON.parse(store()),rows);
});
async function correctAndPreview(a,choice='EMA 20',query=fused){
 const prompt=await a.voice(query);
 assert.match(await a.voice(choice),/draft started/i);
 await a.voice('Preview it');
 return prompt;
}
test('Two manually clarified previews suggest the exact correction without remembering it on disk',async t=>{
 const store=memory(),a=await savedCall(t,store,{previewConfirmed:true});
 assert.match(await correctAndPreview(a),/repeat just/i);
 assert.match(await a.voice('Review correction patterns'),/m820.*ema 20.*one preview/i);
 assert.match(await correctAndPreview(a),/repeat just/i);
 assert.match(await a.voice('Review correction patterns'),/m820.*ema 20.*two previews/i);
 assert.match(await a.voice('Save study corrections for future calls'),/first confirm/i);
 assert.equal(store(),'[]');
 assert.match(await a.voice(fused),/two previews.*gold.*m820.*ema 20/i);
 assert.match(await a.voice('Use that correction'),/draft started.*ema 20.*rsi 14/i);
 assert.equal(a.asked.length,2);
 await a.voice('Preview it');assert.equal(a.asked.length,3);
 assert.equal(store(),'[]');
});
test('A different correction restarts evidence and only matching market, interval and token qualify',async t=>{
 const a=await savedCall(t,memory(),{previewConfirmed:true});
 await correctAndPreview(a);await correctAndPreview(a);
 for(const q of [fused.replace('Gold','Silver'),fused.replace('1 hour','4 hours'),fused.replace('820','850')]){
  assert.match(await correctAndPreview(a,'EMA20',q),/repeat just/i);
 }
 assert.match(await correctAndPreview(a,'SMA 30'),/two previews/i);
 assert.match(await correctAndPreview(a,'SMA 30'),/repeat just/i);
 assert.match(await a.voice(fused),/two previews.*sma 30/i);
});
test('Discarded drafts and interrupted previews do not count',async t=>{
 const a=await savedCall(t,memory(),{previewConfirmed:true});
 await a.voice(fused);await a.voice('EMA 20');await a.voice('Discard voice setup');
 assert.match(await a.voice('Review correction patterns'),/no correction patterns/i);
 const b=await talk35(true);t.after(()=>b.live.dispose());
 await correctAndPreview(b);
 assert.match(await b.voice('Review correction patterns'),/no correction patterns/i);
});
test('Opting out clears pending evidence and restarting the call drops all inferred suggestions',async t=>{
 const a=await savedCall(t,memory(),{previewConfirmed:true});
 await correctAndPreview(a);
 await a.voice(fused);await a.voice('EMA 20');
 assert.match(await a.voice('Stop learning study corrections'),/stopped learning/i);
 await a.voice('Start learning study corrections');await a.voice('Preview it');
 assert.match(await a.voice('Review correction patterns'),/no correction patterns/i);
 await correctAndPreview(a);await correctAndPreview(a);
 assert.match(await a.voice(fused),/two previews/i);
 a.live.end();await a.start();
 assert.match(await a.voice(fused),/repeat just/i);
});
test('Forgetting and rejecting patterns leaves the question open without authorizing reuse',async t=>{
 for(const command of ['Forget that correction','Stop learning study corrections','Forget study corrections','Skip that correction']){
  const a=await savedCall(t,memory(),{previewConfirmed:true});await correctAndPreview(a);await correctAndPreview(a);
  await a.voice(fused);await a.voice(command);
  assert.match(await a.voice('Use that correction'),/unavailable/i,command);
  assert.match(await a.voice('HMA 50'),/draft started.*hma 50/i);
  assert.equal(a.asked.length,2);
 }
});
test('An unconfirmed host response and edits to the corrected step cannot teach a pattern',async t=>{
 const a=await savedCall(t,memory());
 await correctAndPreview(a);
 assert.match(await a.voice('Review correction patterns'),/no correction patterns/i);
 const b=await savedCall(t,memory(),{previewConfirmed:true});
 await b.voice(fused);await b.voice('EMA 20');
 assert.match(await b.voice('Scale voice draft to 30m'),/adjusted/i);
 await b.voice('Preview it');
 assert.match(b.asked[0],/ema 40/);
 assert.match(await b.voice('Review correction patterns'),/no correction patterns/i);
});
test('Clarify an uncertain indicator in either order and remember only the complete answer',async t=>{
 for(const [first,last] of [['E M A','period twenty'],['twenty','EMA on one hour'],['EMA on one hour','digits two zero']]){
  const a=await savedCall(t,memory());await a.voice(fused);
  assert.match(await a.voice(first),/which (period|indicator)/i);
  assert.match(await a.voice('Review study corrections'),/no study corrections/i);
  assert.match(await a.voice(last+' and remember this correction'),/remember.*draft started.*ema 20.*rsi 14/i);
  assert.deepEqual(a.asked,[]);
  await a.voice('Discard voice setup');
  assert.match(await a.voice(fused),/last time.*ema 20/i);
 }
});
test('Reverse-order corrections accept only one complete number and supported name',async t=>{
 for(const phrase of ['twenty EMA','20-period E M A','twenty period exponential moving average','digits two zero for the EMA']){
  const a=await savedCall(t,memory());await a.voice(fused);
  assert.match(await a.voice(phrase),/draft started.*ema 20.*rsi 14/i,phrase);
  assert.deepEqual(a.asked,[]);
 }
});
test('A change of mind supports undo, redo and a repaired period without losing sibling studies',async t=>{
 const a=await savedCall(t,memory());await a.voice(fused);await a.voice('EMA');
 assert.match(await a.voice('Actually SMA'),/have sma/i);
 assert.match(await a.voice('Undo my last choice'),/have ema/i);
 assert.match(await a.voice('Redo my last choice'),/have sma/i);
 assert.match(await a.voice('What do you have so far'),/rsi 14.*missing.*sma period/i);
 assert.match(await a.voice('twenty sorry I meant thirty'),/draft started.*sma 30.*rsi 14/i);
});
test('A replacement period stays attached to just its own question',async t=>{
 const a=await savedCall(t,memory());await a.voice('Set up gold one hour with M820 and M850 and RSI14');
 await a.voice('20');assert.match(await a.voice('no actually thirty'),/period 30/i);
 assert.match(await a.voice('HMA'),/study 2.*indicator and its period/i);
 assert.match(await a.voice('EMA'),/which period/i);
 assert.match(await a.voice('50'),/hma 30.*ema 50.*rsi 14/i);
});
test('Invalid, repeated, duplicate and unrelated replies never fill the held slot',async t=>{
 const a=await savedCall(t,memory());await a.voice(fused);await a.voice('RSI on one hour');
 for(const phrase of ['501','zero','twenty and thirty','14','yes','apply chart setup','20 then clear drawings','20.5']){
  assert.match(await a.voice(phrase),/which period/i,phrase);
  assert.deepEqual(a.asked,[]);
 }
 assert.match(await a.voice('make it 35'),/rsi 35.*rsi 14/i);
});
test('Reset one answer, cancel the setup or override a held suggestion without accepting it',async t=>{
 const a=await taught(t);await a.voice(fused);await a.voice('SMA');
 assert.match(await a.voice('Use that correction'),/unavailable.*sma/i);
 assert.match(await a.voice('Reset this study'),/last time.*ema 20/i);
 await a.voice('30');
 assert.match(await a.voice('Discard voice setup'),/discarded/i);
 assert.match(await a.voice(fused),/last time.*ema 20/i);
 await a.voice('30');
 assert.match(await a.voice('I mean HMA 50'),/draft started.*hma 50.*rsi 14/i);
 assert.deepEqual(a.asked,[]);
});
test('Split answers participate in preview-based learning without persisting',async t=>{
 const store=memory(),a=await savedCall(t,store,{previewConfirmed:true});
 for(const parts of [['EMA','20'],['twenty','EMA']]){
  await a.voice(fused);
  for(const part of parts)await a.voice(part);
  await a.voice('Preview it');
 }
 assert.match(await a.voice(fused),/two previews.*ema 20/i);
 assert.equal(store(),'[]');
});
