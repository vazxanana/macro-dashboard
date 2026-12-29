import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {talk35} from './helpers/talk.mjs';
const src=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
const a='The last completed candle finished near the high of the range;';
const b='the previous swing was still inside the upper boundary of the weekly chart and the next candle stayed close to the middle;';
const c='the later bars formed a second high while the market stayed inside the previous session and the open remained near the low;';
const d='the lower wick tested the recent local support before the close returned inside the range of the last complete candle;';
const e='the next reading will include only candles that have closed since this chart was last updated.';
const long=[a,b,c,d,e].join(' ');
async function pack(t){
 let worker,player,time=0;
 const calls=[],lines=[],nodes=[],window={crypto:{subtle:{}}};
 class Worker{
  constructor(){worker=this;}
  terminate(){}
  postMessage(msg){
   if(msg.type==='init')this.onmessage({data:{type:'ready'}});
   if(msg.type==='say')calls.push({...msg,time});
  }
 }
 class AudioContext{
  state='running';
  get currentTime(){return time/1000;}
  async close(){}
  createBuffer(){return {duration:1,copyToChannel(){}};}
  createBufferSource(){return {connect(){},disconnect(){},stop(){},start(at){nodes.push({at:Math.round(at*1000),node:this});}};}
 }
 runInNewContext(src.replace('await fetchPack(task.signal,progress)','({buffers:{}})'),{window,Worker,AudioContext,atob,AbortController,setTimeout,clearTimeout});
 const voice=window.AureumNeural.create();await voice.install(()=>{});
 const style='am_michael';
 const avatar={quiet(){voice.stop();},aloud(text,done,start,next){
  if(!player){done(true);return true;}
  lines.push({text,next});voice.say(text,style,1,()=>done(true),()=>done(false),start,next);return true;
 },natural:{state:()=>({selected:style}),canStart:text=>voice.canStart(text,style,1)}};
 player=await talk35(false,{player:avatar});
 t.after(()=>{player.live.dispose();voice.dispose();});
 return {...player,calls,lines,nodes,deliver(index,ms){
  time=ms;const {id,parts}=calls[index];
  for(const part of parts)worker.onmessage({data:{id,type:'pcm',samples:new Float32Array(2400).fill(.1)}});
  worker.onmessage({data:{id,type:'done'}});
 },end(i){time=nodes[i].at+1000;nodes[i].node.onended();}};
}
test('long continuation uses one neural inference while the opening plays',async t=>{
 const p=await pack(t);p.live.reply(long);await p.flush();
 assert.equal(p.lines[0].text,a);p.deliver(0,100);
 const prepared=p.calls.length===2;
 if(prepared)p.deliver(1,400);
 assert.equal(p.nodes.length,1);p.end(0);await p.flush();
 if(!prepared)p.deliver(1,1420);
 console.log('long',p.calls.map(m=>m.time),p.nodes.slice(0,2).map(n=>n.at));
 assert.equal(p.nodes[1].at,1140);assert.equal(p.calls[1].parts.length,1);
 assert.equal(p.lines[0].next,b);assert.equal(p.lines[1].text,b);
});
test('a complete second sentence can prepare its first clause',async t=>{
 const p=await pack(t);p.live.reply('The range held. '+b+' '+e);await p.flush();
 p.deliver(0,100);console.log('second',p.calls[1]?.parts[0]?.length);
 assert.equal(p.calls[1].parts[0],b);
});

async function session(t,{warm='',hold=0}={}){
 let rate=1,active=false;
 const clips=[];
 const player={quiet(){},rate:()=>rate,pace(dir){rate=Math.round(rate*10+dir)/10;return true;},
  natural:{state:()=>({selected:'am_michael'}),canStart:text=>warm===text},
  aloud(text,done,start,next){
   if(active)clips.push({text,done,next,rate});
   start?.();
   if(!active||clips.length!==hold)done(true);
   return true;
  }};
 const p=await talk35(false,{player});t.after(()=>p.live.dispose());
 return {...p,clips,play(text){active=true;p.live.reply(text);},words:()=>clips.map(x=>x.text)};
}
test('pack cancellation rejects late worker samples and stale endings',async t=>{
 const p=await pack(t);p.live.reply(long);await p.flush();p.deliver(0,100);
 assert.equal(p.calls.length,2);
 await p.voice('stop');const count=p.nodes.length;
 p.deliver(1,400);p.nodes[0].node.onended?.();await p.flush();
 assert.equal(p.nodes.length,count);assert.ok(!p.lines.some(l=>l.text===b));
});
test('prepared second sentence is claimed once and hands off its tail',async t=>{
 const p=await pack(t);p.live.reply('The range held. '+b+' '+e);await p.flush();
 p.deliver(0,100);p.deliver(1,400);p.end(0);
 assert.equal(p.lines[1].text,b);assert.equal(p.lines[1].next,e);
 assert.equal(p.calls[2].parts[0],e);p.deliver(2,1500);p.end(1);p.end(2);
 assert.deepEqual(p.lines.map(x=>x.text),['The range held.',b,e]);assert.equal(p.calls.length,3);
 assert.equal(p.requests.length,0);
});
test('pause in the second clip resumes only the unheard suffix',async t=>{
 const p=await session(t,{hold:2});p.play(long);const old=p.clips[1].done;
 await p.voice('pause here');const n=p.clips.length;old(true);assert.equal(p.clips.length,n);
 await p.voice('resume your explanation');assert.equal(p.words().slice(n).join(' '),[b,c,d,e].join(' '));
});
test('long multi-clip answers keep sentence numbering and single replay',async t=>{
 const p=await session(t);p.play(long+' Next reading.');
 assert.equal(p.words().slice(0,3).join(' '),long);assert.match(p.words()[3],/rest is on the screen/i);
 await p.voice('count answer sentences');assert.match(p.words().at(-1),/^2 sentences/);
 const n=p.clips.length;await p.voice('read sentence one');assert.equal(p.words().slice(n).join(' '),long);
});
test('warm queued sentence keeps the full cached text',async t=>{
 const warm=b+' '+e,p=await session(t,{warm});p.play('First line. '+warm);
 assert.equal(p.clips[0].next,warm);assert.deepEqual(p.words(),['First line.',warm]);
});
test('extended opening window keeps the late semicolon',async t=>{
 const p=await session(t);p.play(b+' '+e);assert.deepEqual(p.words(),[b,e]);
});
test('no artificial break for long text without a safe boundary',async t=>{
 const p=await session(t),text='The chart shows '+('a sequence of completed bars '.repeat(16))+'today.';
 p.play(text);assert.deepEqual(p.words(),[text]);
});
test('warning and approval context stay in the same queued line',async t=>{
 const p=await session(t),line=b+' do not confirm until the pending details have been read aloud.';
 p.play('First line. '+line);assert.equal(p.clips[0].next,line);assert.equal(p.words()[1],line);
});
test('different price pace skips unusable lookahead and restores speed',async t=>{
 const p=await session(t);await p.voice('slow down prices');
 p.play('Support is 2034.57. The candle closed higher.');
 assert.equal(p.clips[0].next,'');assert.deepEqual(p.clips.map(x=>x.rate),[.9,1]);
});
test('matching price pace keeps preparation across sentence boundaries',async t=>{
 const p=await session(t);await p.voice('slow down prices');
 p.play('Support is 2034.57. Resistance is 2044.85.');
 assert.equal(p.clips[0].next,p.clips[1].text);assert.deepEqual(p.clips.map(x=>x.rate),[.9,.9]);
});
test('already compact queued phrase retains its native pause',async t=>{
 const p=await session(t),line=a+' '+e;
 p.play('First line. '+line);assert.deepEqual(p.words(),['First line.',line]);
 assert.equal(p.clips[0].next,line);
});
