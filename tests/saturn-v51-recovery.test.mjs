import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const calls=[],starts=[],sources=[],device=[],responses=[];
 let clock=Date.UTC(2026,0,1);
 const f=await talk35(false,{player:{quiet(){},aloud(text,done){device.push(text);done(true);return true}},setup:w=>{
  w.Date=class extends Date{static now(){return clock}};
  w.atob=atob;
  const hear=w.fetch;
  w.fetch=async (url,opts)=>{
   const {do:action,text}=JSON.parse(opts.body);
   if(action!=='say')return hear(url,opts);
   calls.push({text,signal:opts.signal});
   const result=responses.shift();
   if(result instanceof Error)throw result;
   if(typeof result==='function')return result();
   const [status=200,retry]=result||[];
   return {ok:status===200,status,headers:{get:()=>retry},json:async()=>({audio:'AA=='})};
  };
  w.AudioContext.prototype.decodeAudioData=async()=>({duration:.1});
  w.AudioContext.prototype.createBufferSource=()=>({connect(){},start(){starts.push(calls.length);sources.push(this)},stop(){this.stopped=true}});
 }});
 t.after(()=>f.live.dispose());
 device.length=0;f.live.offer({hear:true,say:true});
 const reply=async text=>{f.scheduled.get(260)?.();f.live.reply(text);await f.flush()};
 const end=async()=>{sources.at(-1).onended();await f.flush()};
 return {...f,reply,end,device,calls,starts,sources,responses,advance:ms=>clock+=ms,now:()=>clock};
}
test('temporary failure keeps the whole answer on device and tries studio on a fresh turn only',async t=>{
 const p=await session(t);p.responses.push([503]);
 await p.reply('One. Two.');assert.equal(p.calls.length,1);assert.deepEqual(p.device,['One.','Two.']);
 p.advance(2999);await p.reply('Three.');assert.equal(p.calls.length,1);
 p.advance(1);await p.flush();assert.equal(p.calls.length,1);
 await p.reply('Four.');assert.equal(p.calls.at(-1).text,'Four.');assert.equal(p.starts.length,1);
});
test('repeated network failures back off and a successful start restores the short wait',async t=>{
 const p=await session(t);
 p.responses.push(Error('offline'),[502],[200],[500]);
 await p.reply('First.');p.advance(3000);await p.reply('Second.');
 p.advance(5999);await p.reply('Third.');assert.equal(p.calls.length,2);
 p.advance(1);await p.reply('Fourth.');await p.end();await p.reply('Fifth.');
 p.advance(3000);await p.reply('Sixth.');assert.equal(p.calls.length,5);assert.equal(p.starts.length,2);
});
for(const [status,header,delay] of [[429,'12',12000],[429,'invalid',10000],[503,'date',21000],[429,'0',10000]]){
 test('respect studio wait '+status+' '+header+' independently from recognition',async t=>{
  const p=await session(t);
  p.responses.push([status,header==='date'?new Date(p.now()+delay).toUTCString():header]);
  await p.reply('Hello.');await p.voice('check studio voice');
  assert.match(p.device.at(-1),new RegExp('again in '+delay/1000+' seconds'));
  assert.equal(p.requests.length,1);p.advance(delay-1);await p.reply('Still waiting.');
  assert.equal(p.calls.length,1);p.advance(1);await p.reply('Ready.');
  assert.equal(p.starts.length,1);assert.equal(p.calls.length,2);
 });
}
for(const status of [401,403,404,410])test('permanent refusal '+status+' disables studio for this call',async t=>{
 const p=await session(t);p.responses.push([status]);await p.reply('First.');
 p.advance(300000);await p.reply('Second.');await p.voice('studio voice status');
 assert.match(p.device.at(-1),/unavailable for this call/);assert.equal(p.calls.length,1);
});
test('prefetch refusal does not request the failed sentence again or stop the first line',async t=>{
 const p=await session(t);p.responses.push([200],[429,'8']);await p.reply('First. Second.');
 assert.equal(p.calls.length,2);assert.equal(p.starts.length,1);
 assert.deepEqual(p.device,[]);p.advance(9000);await p.end();
 assert.deepEqual(p.device,['Second.']);assert.equal(p.calls.length,2);
 await p.reply('Third.');assert.equal(p.starts.length,2);
});
test('timeout aborts audio, ignores late response and permits a later fresh reply',async t=>{
 const p=await session(t);let release;
 p.responses.push(()=>new Promise(resolve=>release=resolve));await p.reply('Slow.');
 p.scheduled.get(3500)();await p.flush();
 assert.ok(p.calls[0].signal.aborted);assert.deepEqual(p.device,['Slow.']);
 release({ok:true,json:async()=>({audio:'AA=='})});await p.flush();assert.equal(p.starts.length,0);
 await p.voice('why did your voice change');assert.match(p.device.at(-1),/slow to start/);
 p.advance(3000);await p.reply('New.');assert.equal(p.starts.length,1);
});
test('cancelled prefetch cannot suspend a later session or play after end',async t=>{
 const p=await session(t);let release;
 p.responses.push([200],()=>new Promise(resolve=>release=resolve));await p.reply('First. Second.');
 p.live.end();assert.ok(p.calls[1].signal.aborted);
 release({ok:false,status:403});await p.flush();assert.equal(p.starts.length,1);assert.deepEqual(p.device,[]);
});
