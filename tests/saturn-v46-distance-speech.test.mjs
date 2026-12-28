import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function conversation(t,options={}){
 const chart={market:'xau',frame:'1h',layout:1,activeChart:1,ready:true};
 const call=await talk35(false,{speechChart:()=>chart,...options});
 t.after(()=>call.live.dispose());
 return {...call,chart};
}
const one='Alert me when within half a percent of the man high';
const pair='Notify me when within 0.35% of sup ply low and two points of the man high';
test('Clarification keeps the exact threshold and boundary and reads back unresolved terms',async t=>{
 const a=await conversation(t);
 assert.match(await a.voice(one),/supply or demand/i);
 assert.match(await a.voice('What did you hear?'),/half a percent.*the man.*high/i);
 assert.deepEqual(a.asked,[]);
 await a.voice('Demand');
 assert.deepEqual(a.asked,['alert me when within half a percent of demand high']);
 assert.match(await a.voice(one),/supply or demand/i);
});
test('Two spoken ambiguities resolve before one combined submission, and only explicit choices are learned',async t=>{
 const a=await conversation(t);
 assert.match(await a.voice(pair),/first distance alert/);
 assert.match(await a.voice('Remember supply'),/second distance alert/);
 assert.deepEqual(a.asked,[]);
 await a.voice('Demand');
 assert.deepEqual(a.asked,['notify me when within 0.35% of supply low and two points of demand high']);
 assert.match(await a.voice(pair),/second distance alert/);
 await a.voice('Remember demand');
 await a.voice('Watch the man for returns');
 assert.equal(a.asked.at(-1),'watch demand for returns');
});
test('Duplicate sides need a numbered correction and keep the distances in the original order',async t=>{
 const a=await conversation(t);
 assert.match(await a.voice('Notify me when within 1% of demand low and two points of demand high'),/both distance alerts/i);
 assert.match(await a.voice('Supply'),/first or second/i);
 assert.deepEqual(a.asked,[]);await a.voice('First supply');
 assert.deepEqual(a.asked,['notify me when within 1% of supply low and two points of demand high']);
});
test('Abandoning a pair never saves the partially confirmed pronunciation',async t=>{
 const a=await conversation(t);await a.voice(pair);await a.voice('Remember supply');
 assert.match(await a.voice('Cancel that alert request'),/Cancelled/);
 assert.match(await a.voice('Review zone pronunciations'),/No saved/);
 assert.deepEqual(a.asked,[]);
});
test('Changed or newly opened previews and chart switches invalidate the outstanding question',async t=>{
 for(const change of ['panel','preview','opened','expired']){
  let preview=change==='preview'?Symbol():null,now=Date.now();
  const a=await conversation(t,{zonePreview:()=>preview,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  await a.voice(one);
  if(change==='panel')a.chart.activeChart=2;
  else if(change==='expired')now+=30000;
  else preview=Symbol();
  assert.match(await a.voice('Remember demand'),/changed|expired/i,change);
  assert.deepEqual(a.asked,[]);
 }
});
test('A revoked device pronunciation cannot complete the second part of an alert',async t=>{
 let saved=[{sound:'sup ply',side:'supply'}];
 const a=await conversation(t,{zoneSounds:()=>saved});
 assert.match(await a.voice(pair),/second distance alert/);saved=[];
 assert.match(await a.voice('demand'),/pronunciation changed/i);
 assert.deepEqual(a.asked,[]);
});
test('Unclear distance values must be repeated in full before any pronunciation is learned',async t=>{
 const a=await conversation(t);
 for(const value of ['to points','0,5 percent','0 percent','half a mile','1 point and buy']){
  assert.match(await a.voice('Alert me when within '+value+' of the man'),/verify the distance/i,value);
 }
 assert.deepEqual(a.asked,[]);
});
test('A casual spoken correction resolves the question once and does not save a preference',async t=>{
 const a=await conversation(t);await a.voice(one);await a.voice('No, I said demand please.');
 assert.deepEqual(a.asked,['alert me when within half a percent of demand high']);
 assert.match(await a.voice(one),/supply or demand/i);
 await a.voice('Never mind');
 assert.match(await a.voice('Review zone pronunciations'),/No saved/);
});
test('A bare number reuses only the requested unit and keeps the original edge',async t=>{
 const a=await conversation(t);
 assert.match(await a.voice('Alert me when within to points of demand high'),/verify the distance/i);
 assert.deepEqual(a.asked,[]);
 await a.voice('I meant three');
 assert.deepEqual(a.asked,['alert me when within three points of demand high']);
});
test('A bare unit completes the saved number and a full answer can replace both fields',async t=>{
 const a=await conversation(t);
 assert.match(await a.voice('Notify me when within 0.25 of supply low'),/points or percent/i);
 await a.voice('Percent');
 assert.deepEqual(a.asked,['notify me when within 0.25 percent of supply low']);
 await a.voice('Notify me when within for points of supply low');
 await a.voice('Actually make that half a percent');
 assert.equal(a.asked.at(-1),'notify me when within half a percent of supply low');
});
test('Two unclear amounts and an unclear side resolve in sequence before submitting',async t=>{
 const a=await conversation(t);
 const q='Let me know when price gets within won point of supply high and within 0.35 of the man low';
 assert.match(await a.voice(q),/first alert/i);
 assert.match(await a.voice('Two points'),/second alert/i);
 assert.match(await a.voice('Read that back'),/two points of supply high.*0.35.*the man/i);
 assert.match(await a.voice('Percent'),/supply or demand/i);
 assert.deepEqual(a.asked,[]);
 await a.voice('Demand');
 assert.deepEqual(a.asked,['let me know when price gets within two points of supply high and within 0.35 percent of demand low']);
});
test('Missing units never assume a percentage or allow a number beyond the limit',async t=>{
 const a=await conversation(t);
 await a.voice('Alert me when within 120 of demand');
 for(const q of ['yes','percent','0 points','1 point of demand and 2 points']){
  await a.voice(q);assert.deepEqual(a.asked,[],q);
 }
 await a.voice('points');assert.deepEqual(a.asked,['alert me when within 120 points of demand']);
});
test('Pair corrections cannot alter a valid earlier term, even with matching spoken quantities',async t=>{
 const a=await conversation(t);
 await a.voice('Notify me when within 2 points of supply low and to points of demand high');
 await a.voice('I said four');
 assert.deepEqual(a.asked,['notify me when within 2 points of supply low and four points of demand high']);
});
test('Cancelled, expired and moved requests never apply a delayed amount',async t=>{
 for(const change of ['cancel','age','panel','preview']){
  let now=Date.now(),preview=null;
  const a=await conversation(t,{zonePreview:()=>preview,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  await a.voice('Alert me when within for points of demand low');
  if(change==='age')now+=30000;
  if(change==='panel')a.chart.activeChart=2;
  if(change==='preview')preview=Symbol();
  if(change==='cancel')await a.voice('Cancel that alert request');
  else assert.match(await a.voice('four'),/expired|changed/i);
  assert.deepEqual(a.asked,[]);
 }
});
test('Shared threshold requests still reach both zones without pronunciation changes',async t=>{
 const a=await conversation(t);await a.voice('Alert me when within one point of supply and demand');
 assert.deepEqual(a.asked,['alert me when within one point of supply and demand']);
});
test('A new question releases the old request instead of trapping the conversation',async t=>{
 const a=await conversation(t);
 await a.voice('Alert me when within to points of demand low');
 await a.voice('Show distance alerts');
 assert.match(a.asked[0],/show distance alerts/i);
 await a.voice('two points');
 assert.ok(a.asked.every(q=>!q.includes('demand low')));
});
test('A complete replacement request supersedes the unsent question',async t=>{
 const a=await conversation(t);
 await a.voice('Alert me when within to points of demand low');
 await a.voice('Could you notify me when within one point of supply high?');
 assert.deepEqual(a.asked,['notify me when within one point of supply high']);
});
function briefReply(a,{manual=false,steady=false,length=8}={}){
 a.scheduled.get(260)?.();
 for(let i=0;i<30;i++)a.feed(.001,33);
 for(let i=0;i<length;i++){
  const x=steady?700:[540,810,1090,970,720,810,690,520,740][i];
  a.feed(x/32768,x);
 }
 if(manual)a.elements.find(e=>e.dataset.action==='send').onclick();
 else for(let i=0;i<30;i++)a.feed(.001,33);
}
test('Brief 160 and 180 ms replies fill the pending number in automatic and manual modes',async t=>{
 for(const manual of [false,true])for(const length of [8,9]){
  const a=await conversation(t,{frameSize:320});
  await a.voice('Notify me when within to points of supply low');
  briefReply(a,{manual,length});assert.equal(a.requests.length,2);
  a.requests[1].finish('Two.');await a.flush();
  assert.deepEqual(a.asked,['notify me when within two points of supply low']);
 }
});
test('Two short consecutive replies resolve the unit and side in order',async t=>{
 const a=await conversation(t,{frameSize:320});
 await a.voice('Alert me when within 0.25 of the man high');
 briefReply(a);a.requests.at(-1).finish('Percent.');await a.flush();
 assert.deepEqual(a.asked,[]);assert.match(a.spoken.join(' '),/supply or demand/i);
 briefReply(a);a.requests.at(-1).finish('Demand.');await a.flush();
 assert.deepEqual(a.asked,['alert me when within 0.25 percent of demand high']);
});
test('Short steady sounds and 140 ms fragments stay local during alert clarification',async t=>{
 const a=await conversation(t,{frameSize:320});await a.voice(one);
 briefReply(a,{steady:true});briefReply(a,{length:7});assert.equal(a.requests.length,1);
 briefReply(a);assert.equal(a.requests.length,2);
 a.requests.at(-1).finish('Supply');await a.flush();assert.equal(a.asked.length,1);
});
test('Brief transcripts cannot approve, teach, change units or act outside the expected reply',async t=>{
 for(const phrase of ['Approve drawing','Remember supply','Two then remove all drawings','Five percent','0','[noise]']){
  const a=await conversation(t,{frameSize:320});
  await a.voice('Notify me when within to points of demand high');
  briefReply(a);a.requests.at(-1).finish(phrase);await a.flush();
  assert.deepEqual(a.asked,[],phrase);
  assert.match(a.spoken.join(' '),/repeat the number/i);
  await a.voice('Three');assert.deepEqual(a.asked,['notify me when within three points of demand high']);
 }
});
test('Short reply is discarded when the chart, preview or time changes during recognition',async t=>{
 for(const mode of ['panel','preview','age']){
  let preview=null,now=Date.now();
  const a=await conversation(t,{frameSize:320,zonePreview:()=>preview,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  await a.voice(one);briefReply(a);
  if(mode==='panel')a.chart.activeChart=2;
  if(mode==='preview')preview=Symbol();
  if(mode==='age')now+=30000;
  a.requests.at(-1).finish('Demand');await a.flush();
  assert.deepEqual(a.asked,[]);assert.match(a.spoken.join(' '),/changed|expired/);
 }
});
test('Installed speech shortens questions but an explicit readback keeps the original request',async t=>{
 const played=[];let selected;
 const player={quiet(){},aloud(text,done){played.push(text);done(true);return true;},
  natural:{choose(id){selected=id;return true;},state:()=>({selected,ready:true}),canStart:()=>true}};
 const a=await conversation(t,{player});
 await a.voice('Use Michael’s voice');
 await a.voice('Alert me when within to points of supply low');
 assert.equal(played.at(-1),'How many points?');
 await a.voice('Read that back');assert.match(played.join(' '),/to points of supply low/);
 await a.voice('Alert me when within for percent of demand');
 assert.equal(played.at(-1),'What percentage?');
 await a.voice('Alert me when within 1 of supply low and 2 of demand high');
 assert.equal(played.at(-1),'First alert. Points or percent?');
 await a.voice('Points');assert.equal(played.at(-1),'Second alert. Points or percent?');
 assert.deepEqual(a.asked,[]);
});
test('Talk joins an amount and boundary across punctuation and repeated bridge words',async t=>{
 const a=await conversation(t);
 await a.voice('Alert me when within.');
 assert.ok(a.scheduled.has(2300));assert.deepEqual(a.asked,[]);
 await a.voice('Within zero point...');
 await a.voice('Three five percent of.');
 assert.deepEqual(a.asked,[]);
 await a.voice('Of the supply low.');
 assert.deepEqual(a.asked,['alert me when within zero point three five percent of supply low']);
});
test('A paused second alert does not start the first alert prematurely',async t=>{
 const a=await conversation(t);
 await a.voice('Notify me when within two points of supply high and.');
 await a.voice('And within half a');
 assert.deepEqual(a.asked,[]);
 await a.voice('Percent of demand low.');
 assert.deepEqual(a.asked,['notify me when within two points of supply high and within half a percent of demand low']);
});
test('Mark and watch retains both filters over consecutive pauses',async t=>{
 const a=await conversation(t);
 await a.voice('Mark and watch supply for.');
 await a.voice('For returns and...');
 await a.voice('Demand for.');
 assert.deepEqual(a.asked,[]);
 await a.voice('Breaks.');
 assert.deepEqual(a.asked,['mark supply and demand over 50 candles then watch supply for returns and demand for breaks']);
});
test('A timeout leaves the chart alone and a stale timer cannot submit a completed request twice',async t=>{
 const a=await conversation(t);
 await a.voice('Notify me when within two points of.');
 a.scheduled.get(2300)();assert.match(a.spoken.join(' '),/Nothing was applied/);
 assert.deepEqual(a.asked,[]);
 await a.voice('Alert me when within two');
 const late=a.scheduled.get(2300);
 await a.voice('points of supply');late();
 assert.deepEqual(a.asked,['alert me when within two points of supply']);
});
test('A changed panel, preview or expired conversation invalidates the held speech',async t=>{
 for(const change of ['panel','preview','expired']){
  let preview=null,now=Date.now();
  const a=await conversation(t,{zonePreview:()=>preview,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
  await a.voice('Notify me when within two points of.');
  if(change==='preview')preview=Symbol();
  if(change==='panel')a.chart.activeChart=2;
  if(change==='expired')now+=30000;
  assert.match(await a.voice('Supply low'),/changed|expired/);
  assert.deepEqual(a.asked,[]);
 }
});
test('Split transcripts join in utterance order even if recognition returns backwards',async t=>{
 const a=await conversation(t);a.speak();a.speak();
 a.requests[1].finish('Of demand high.');await a.flush();assert.deepEqual(a.asked,[]);
 a.requests[0].finish('Alert me when within one point of.');await a.flush();
 assert.deepEqual(a.asked,['alert me when within one point of demand high']);
});
test('After a longer pause only the missing target is requested and readback preserves the amount',async t=>{
 const a=await conversation(t);
 await a.voice('Please notify me when within half a percent of the...');
 a.scheduled.get(2300)();assert.match(a.spoken.join(' '),/Which zone/);
 assert.match(await a.voice('Read that back'),/half a percent of/);
 assert.deepEqual(a.asked,[]);await a.voice('I meant supply high.');
 assert.deepEqual(a.asked,['notify me when within half a percent of supply high']);
});
test('A short missing target answer completes a second alert, leaving the first amount untouched',async t=>{
 const a=await conversation(t,{frameSize:320});
 await a.voice('Alert me when within one point of supply low and 2% of');
 a.scheduled.get(2300)();assert.deepEqual(a.asked,[]);
 briefReply(a);a.requests.at(-1).finish('Demand.');await a.flush();
 assert.deepEqual(a.asked,['alert me when within one point of supply low and 2% of demand']);
});
test('A missing target cannot be approved, learned from a blank, or attached to a different preview',async t=>{
 let preview=Symbol();const a=await conversation(t,{zonePreview:()=>preview});
 await a.voice('Tell me when within one point of');a.scheduled.get(2300)();
 await a.voice('Approve drawing');await a.voice('Remember demand');
 assert.deepEqual(a.asked,[]);preview=Symbol();
 assert.match(await a.voice('Supply'),/changed|expired/);assert.deepEqual(a.asked,[]);
});
test('Unrelated speech, gaps and cancellation cannot complete half a chart action',async t=>{
 for(const next of ['Never mind','Show me gold','returns and remove my drawings','returns [inaudible]']){
  const a=await conversation(t);await a.voice('Mark and watch supply for.');
  const stale=a.scheduled.get(2300);
  await a.voice(next);stale();assert.deepEqual(a.asked,[],next);
 }
});
test('A split watch can still clarify a misheard target before drawing',async t=>{
 const a=await conversation(t);await a.voice('Mark and watch some ply for.');
 assert.match(await a.voice('Brakes.'),/supply or demand/i);
 assert.deepEqual(a.asked,[]);await a.voice('Supply');
 assert.deepEqual(a.asked,['mark supply over 50 candles then watch supply for breaks']);
});
test('An inline amount repair replaces both the number and unit before the only submission',async t=>{
 const a=await conversation(t);
 await a.voice('Notify me when within two points, actually half a percent of supply low.');
 await a.voice('Alert me when within one point of demand high, sorry, make that 0.25% instead.');
 assert.deepEqual(a.asked,['notify me when within half a percent of supply low','alert me when within 0.25% of demand high']);
});
test('Spoken target and edge corrections keep the other fields intact',async t=>{
 const a=await conversation(t);
 await a.voice('Alert me when within two points of supply low, no I meant demand.');
 await a.voice('Notify me when within 1% of demand high, actually the lower boundary.');
 await a.voice('Tell me when within one point of supply low, I mean the whole zone.');
 assert.deepEqual(a.asked,['alert me when within two points of demand low','notify me when within 1% of demand lower','tell me when within one point of supply']);
});
test('Named pair corrections preserve both positions and units',async t=>{
 const a=await conversation(t);
 const start='Alert me when within 0.5% of supply low and two points of demand high, actually ';
 await a.voice(start+'make the first one three points.');
 await a.voice(start+'second one low.');
 assert.deepEqual(a.asked,['alert me when within three points of supply low and two points of demand high',
  'alert me when within 0.5% of supply low and two points of demand low']);
});
test('A paused correction prevents the original threshold from taking effect',async t=>{
 const a=await conversation(t);
 await a.voice('Alert me when within 1% of supply high, actually...');
 assert.deepEqual(a.asked,[]);
 await a.voice('Make that two points.');
 assert.deepEqual(a.asked,['alert me when within two points of supply high']);
});
test('An uncertain replacement still needs pronunciation clarification',async t=>{
 const a=await conversation(t);
 assert.match(await a.voice('Let me know when within two points of supply high, I meant the man low.'),/supply or demand/i);
 assert.deepEqual(a.asked,[]);
 await a.voice('Demand');
 assert.deepEqual(a.asked,['let me know when within two points of demand low']);
});
test('Malformed corrections cannot submit the original alert or a separate action',async t=>{
 for(const change of ['0%','200 percent','-4 points','two points and remove my drawings','second one low','two points actually three points']){
  const a=await conversation(t);await a.voice('Notify me when within 1 point of supply low, actually '+change);
  assert.deepEqual(a.asked,[],change);
 }
});
const pairedCorrection='Notify me when within 1% of supply high and 2 points of demand low, actually three points.';
test('A trailing amount on a pair asks which one, reads back both and updates only the chosen side',async t=>{
 for(const which of ['first','second']){
  const a=await conversation(t);
  assert.match(await a.voice(pairedCorrection),/first or second/);
  assert.match(await a.voice('Read that back'),/supply high.*demand low/);
  assert.deepEqual(a.asked,[]);
  await a.voice('The '+which+' one.');
  assert.deepEqual(a.asked,[which==='first'?'notify me when within three points of supply high and 2 points of demand low':
    'notify me when within 1% of supply high and three points of demand low']);
 }
});
test('Pair clarification expires on panel changes and holds a pending preview',async t=>{
 const preview=Symbol(),a=await conversation(t,{zonePreview:()=>preview});
 await a.voice(pairedCorrection);
 await a.voice('Approve drawing');
 assert.deepEqual(a.asked,[]);
 a.chart.activeChart=2;
 assert.match(await a.voice('first'),/changed|expired/);
 assert.deepEqual(a.asked,[]);
});
test('A complete spoken replacement can repair a homophone or unfinished quantity before the target',async t=>{
 const a=await conversation(t);
 await a.voice('Alert me when within to points, sorry three points of demand.');
 await a.voice('Notify me when within two, actually four percent of supply low.');
 assert.deepEqual(a.asked,['alert me when within three points of demand','notify me when within four percent of supply low']);
});
