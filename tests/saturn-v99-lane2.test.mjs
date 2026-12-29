import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
import {createRequire} from 'node:module';
const {spoken}=createRequire(import.meta.url)('../assets/companion-live.js');
const first='Gold finished near the upper edge of its recent range';
const second='the last closed candle still sits below the previous high and the next reading will use another completed bar.';
const long=first+'; '+second;
async function session(t,{hold=0,neural=false,warm=false}={}){
 const calls=[],starts=[],ahead=[],done=[];
 let elapsed=0,playing=false;
 const player={quiet(){},natural:neural?{state:()=>({selected:'pack'}),canStart:()=>{if(warm===null)throw Error("cache unavailable");return warm;}}:undefined,
  aloud(text,end,start,next){
   calls.push(text);ahead.push(next);done.push(end);
   elapsed+=40+2*text.length;starts.push(elapsed);start?.();
   if(!playing||hold!==calls.length)end(true);
   return true;
  }};
 const p=await talk35(false,{player});t.after(()=>p.live.dispose());
 return {...p,calls,starts,ahead,done,play(text){
  playing=true;elapsed=0;calls.length=starts.length=done.length=ahead.length=0;
  p.live.reply(text);
 }};
}
for(const [label,line,head] of [
 ['semicolon',long,first+';'],
 ['contrast',first+', but '+second,first+','],
 ['transition',first+' while '+second,first],
 ['colon','There are two separate reasons for the difference: '+second,'There are two separate reasons for the difference:'],
 ['late comma',first+' on the hourly chart over the previous session, although '+second,first+' on the hourly chart over the previous session,']
])test('first local start for '+label,async t=>{
 const p=await session(t);p.play(line);console.log(label,p.starts[0],p.calls[0].length);
 assert.equal(p.calls[0],head);assert.equal(p.starts[0],40+head.length*2);
 assert.equal(p.calls.join(' '),line);assert.equal(p.requests.length,0);
});
test('cold neural opening prepares the remainder, cached full line is left intact',async t=>{
 const cold=await session(t,{neural:true}),warm=await session(t,{neural:true,warm:true});
 cold.play(long);warm.play(long);
 assert.deepEqual(cold.calls,[first+';',second]);assert.equal(cold.ahead[0],second);
 assert.deepEqual(warm.calls,[long]);
});
test('pause during the tail resumes only the tail, ignores the old callback',async t=>{
 const p=await session(t,{hold:2});p.play(long);
 const old=p.done[1];await p.voice('Pause here');const index=p.calls.length;
 old(true);assert.equal(p.calls.length,index);
 await p.voice('Resume your explanation');
 assert.deepEqual(p.calls.slice(index),[second]);assert.deepEqual(p.asked,[]);
});
test('cancelling during the opening silences a late completion',async t=>{
 const p=await session(t,{hold:1});p.play(long);
 const old=p.done[0];await p.voice('stop');old(true);
 assert.ok(!p.calls.includes(second));assert.deepEqual(p.asked,[]);
});
test('count and replay keep authored sentence boundaries',async t=>{
 const p=await session(t);p.play(long+' Next reading.');
 await p.voice('count answer sentences');assert.match(p.calls.at(-1),/^2 sentences/);
 const index=p.calls.length;await p.voice('read sentence one');
 assert.equal(p.calls.slice(index).join(' '),long);assert.deepEqual(p.asked,[]);
});
test('chart identifiers, signed decimals, grouped prices and indicator periods stay together',async t=>{
 const p=await session(t);
 p.play('EUR/USD retraced from 1.09875 to 1.08765 near EMA 20; '+second);
 assert.match(p.calls[0],/1\.09875 to 1\.08765 near EMA 20;$/);
 assert.equal(p.calls[1],second);
 p.play('XAU/USD closed at 2,034.50 near the prior high, but '+second);
 assert.match(p.calls[0],/^gold closed at two thousand thirty four point five zero near the prior high,$/);
 assert.equal(p.calls[1],'but '+second);
 assert.equal(spoken('BRK.B is down -0.25% vs. SPX500.').length,1);
});
test('dotted market and time initials stay with their subjects',()=>{
 assert.deepEqual(spoken('U.S. yields rose at 9:15 a.m. local time. U.K. rates held.'),['U S yields rose at 9:15 A M local time.','U K rates held.']);
 assert.deepEqual(spoken('The event is at 9 a.m. The chart is delayed.'),['The event is at 9 A M.','The chart is delayed.']);
});
test('chart shorthand, titles and examples avoid false sentence boundaries',()=>{
 assert.deepEqual(spoken('Dr. Jones compared RSI vs. EMA on chart No. 2. Use e.g. the prior close, i.e. the last completed price.'),['Dr Jones compared RSI versus EMA on chart Number 2.','Use for example the prior close, that is the last completed price.']);
});
test('prices, indicator lists and time punctuation are not break cues',async t=>{
 const p=await session(t);
 const text='The active chart shows resistance around 2034.45, 2050.12 and 2060.03 with EMA 20, 50 and 100 continuing to move higher during the trading session at 10:30 local time.';
 p.play(text);assert.deepEqual(p.calls,[text]);
});
test('short lines, guarded instructions and tiny tails stay whole',async t=>{
 const p=await session(t);
 for(const line of [first+'; price held.',first+'; do not confirm this change until '+second,first+'; warning, '+second,first+' '+second.slice(0,-1)+'; price held.']){
  p.play(line);assert.deepEqual(p.calls,[line]);
 }
});
test('the studio receives one complete unchanged request',async t=>{
 const sent=[];
 const p=await talk35(false,{setup(w){
  const original=w.fetch;w.atob=atob;
  w.fetch=async (url,opt)=>{
   const body=JSON.parse(opt.body);if(body.do!=='say')return original(url,opt);
   sent.push(body.text);return {ok:true,json:async()=>({audio:'AA=='})};
  };
  w.AudioContext.prototype.decodeAudioData=async()=>({duration:1});
  w.AudioContext.prototype.createBufferSource=()=>({connect(){},start(){queueMicrotask(()=>this.onended?.());},stop(){}});
 }});
 t.after(()=>p.live.dispose());p.live.offer({hear:true,say:true});p.live.reply(long);await p.flush();
 assert.deepEqual(sent,[long]);
});
test('an unavailable neural cache check preserves the original playback path',async t=>{
 const p=await session(t,{neural:true,warm:null});p.play(long);
 assert.deepEqual(p.calls,[long]);
});
test('embedded phrases do not make artificial clause breaks',async t=>{
 const p=await session(t);
 for(const part of ['so far this morning','yet to be tested','instead of another session']){
  const text=first+' '+part+' during the current chart review of the latest available completed candles on the hourly timeframe.';
  p.play(text);assert.deepEqual(p.calls,[text]);
 }
});

test('a negative response before a price remains a sentence, while a labeled index expands',()=>{
 assert.deepEqual(spoken('No. 31.5 is above it.'),['No.','31.5 is above it.']);
 assert.deepEqual(spoken('Check panel No. 2. No. 31.5 is above it.'),['Check panel Number 2.','No.','31.5 is above it.']);
});
