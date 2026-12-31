import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const levels=[540,810,1090,970,720,810,690,520];
async function open(t,{start='draft a box',quick=false,early=true}={}){
 let now=1000;
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const a=await talk35(false,{frameSize:320,speechChart:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now;}}}});
 t.after(()=>a.live.dispose());
 if(quick)await a.voice('speed up talk');
 if(early)await a.voice('enable early transcription');
 if(start)await a.voice(start);
 const quiet=n=>{for(let i=0;i<n;i++)a.feed(.001,33);};
 const begin=(xs=levels)=>{
  a.scheduled.get(260)?.();a.spoken.length=0;a.requests.length=0;
  quiet(30);for(const x of xs)a.feed(x/32768,x);
 };
 return {...a,state,quiet,begin,expire:()=>now+=30000};
}
for(const quick of [false,true])for(const size of [8,9])test('brief drawing number, frames '+size+' quick '+quick,async t=>{
 const p=await open(t,{quick});p.begin([...levels,900].slice(0,size));
 p.quiet(7);assert.equal(p.requests.length,0);p.quiet(1);assert.equal(p.requests.length,1);
 p.requests[0].finish('twelve');await p.flush();p.quiet(quick?6:14);await p.flush();
 assert.deepEqual(p.spoken,[]);p.quiet(1);await p.flush();
 assert.match(p.spoken.join(' '),quick?/Ready/:/box, 12/);assert.equal(p.requests.length,1);assert.deepEqual(p.asked,[]);
 await p.voice('preview drawings');assert.deepEqual(p.asked,['draw a box around the last 12 candles']);
});
test('brief study clarification keeps original question through early recognition',async t=>{
 const p=await open(t,{start:'Set up Gold 1 hour with M820 and RSI14'});
 for(const [word,re] of [['EMA',/which period/i],['20',/draft started/i]]){
  p.begin();p.quiet(8);assert.equal(p.requests.length,1);p.requests[0].finish(word);
  await p.flush();assert.deepEqual(p.spoken,[]);p.quiet(15);await p.flush();assert.match(p.spoken.join(' '),re);
 }
 assert.deepEqual(p.asked,[]);
});
for(const event of ['market','frame','activeChart','expired'])test('cancel early number on '+event,async t=>{
 const p=await open(t);p.begin();p.quiet(8);const req=p.requests[0];assert.ok(req);
 if(event==='expired')p.expire();else p.state[event]='other';
 p.quiet(15);await p.flush();assert.ok(req.signal.aborted);assert.equal(p.requests.length,1);
 req.finish('twelve');await p.flush();assert.deepEqual(p.asked,[]);assert.match(p.spoken.join(' '),/changed or expired/);
});
for(const [label,start,xs] of [['steady','draft a box',Array(8).fill(700)],['too short','draft a box',levels.slice(1)],['no question',null,levels],['completed draft','draft a box over ten candles',levels]])
 test('no brief upload for '+label,async t=>{
  const p=await open(t,{start});p.begin(xs);p.quiet(30);assert.equal(p.requests.length,0);
 });
test('default waits and sends identical audio',async t=>{
 const p=await open(t,{early:false}),q=await open(t);
 p.begin();q.begin();p.quiet(22);q.quiet(8);assert.equal(p.requests.length,0);p.quiet(1);
 assert.equal(p.requests[0].audio,q.requests[0].audio);
});
test('resume cancels speculation and uses whole phrase only',async t=>{
 const p=await open(t);p.begin();p.quiet(8);const req=p.requests[0];req.finish('twelve');await p.flush();
 for(const x of levels)p.feed(x/32768,x);
 assert.ok(req.signal.aborted);p.quiet(23);assert.equal(p.requests.length,2);
 p.requests[1].finish('twenty');await p.flush();assert.match(p.spoken.join(' '),/box, 20/);assert.deepEqual(p.asked,[]);
});
test('early recognition controls keep active draft',async t=>{
 const p=await open(t);assert.match(await p.voice('early transcription status'),/on for this call/);
 assert.match(await p.voice('review early transcription'),/head start/);
 assert.match(await p.voice('disable early transcription'),/before uploading/);
 assert.match(await p.voice('early transcription status'),/is off/);
 p.begin();p.quiet(22);assert.equal(p.requests.length,0);p.quiet(1);
 p.requests[0].finish('ten');await p.flush();assert.match(p.spoken.join(' '),/box, 10/);
});
test('brief answer cannot preview or approve',async t=>{
 const p=await open(t);
 for(const text of ['preview drawings','approve drawing','delete drawing one']){
  p.begin();p.quiet(8);p.requests[0].finish(text);p.quiet(15);await p.flush();
  assert.deepEqual(p.asked,[]);assert.match(p.spoken.join(' '),/How many candles/);
 }
});
test('hang up aborts unfinished early answer',async t=>{
 const p=await open(t);p.begin();p.quiet(8);const req=p.requests[0];
 p.tap();await p.flush();assert.ok(req.signal.aborted);req.finish('twenty');await p.flush();assert.deepEqual(p.asked,[]);
});
